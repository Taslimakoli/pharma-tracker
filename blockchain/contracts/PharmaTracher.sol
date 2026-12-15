// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import {MerkleProof} from "@openzeppelin/contracts/utils/cryptography/MerkleProof.sol";

/// @title PharmaTracker
/// @notice Registry of medicine batches with a fixed supply of packs. Each pack carries
///         its own secret code, and only a Merkle root of all pack codes is stored
///         on-chain. The admin assigns packs to approved pharmacies, and pharmacies can
///         return stock to the company once its batch has expired.
/// @dev Off-chain flow (done in the admin's browser):
///      1. For each pack `serial` (0 to packCount - 1), generate a random `secret`.
///      2. `codeHash = keccak256(secret)`.
///      3. Leaf = keccak256(bytes.concat(keccak256(abi.encode(serial, codeHash)))), which
///         is what StandardMerkleTree from the OpenZeppelin merkle-tree library builds
///         with leaf types ["uint32", "bytes32"].
///      4. Send only the Merkle root to `listBatch`. Print `serial` visibly on the pack
///         and `secret` under a scratch-off label.
///      Repeat-scan ("already verified") detection is off-chain, in the backend, so
///      customers never pay gas. All prices are in wei.
contract PharmaTracker {
    /*//////////////////////////////////////////////////////////////
                                 TYPES
    //////////////////////////////////////////////////////////////*/

    /// @notice State of a pharmacy's latest return request for one batch.
    enum ReturnStatus {
        None,
        Requested,
        AcceptedByCompany,
        Rejected
    }

    /// @notice Data the admin supplies when listing a batch.
    /// @dev Grouped in a struct to keep `listBatch` readable and avoid "stack too deep".
    struct BatchInput {
        string manufacturer;
        string name;
        bytes32 imageHash; // keccak256 of the product image stored off-chain
        bytes32 merkleRoot; // root of all pack-code leaves
        uint256 shelfLifeDays; // days from now until expiry
        uint256 price; // per pack, in wei
        uint32 packCount; // fixed supply, can never change
    }

    /// @notice Stored record of a listed batch.
    /// @dev Storage layout: manufacturer, name, imageHash and merkleRoot take one slot
    ///      each (a string longer than 31 bytes uses extra slots); batchCode,
    ///      manufactureDate, expiryDate, packCount, unassignedPacks and isActive are
    ///      packed into one slot (29 bytes); price takes the last slot.
    ///      A batch exists when manufactureDate != 0.
    struct Batch {
        string manufacturer;
        string name;
        bytes32 imageHash;
        bytes32 merkleRoot;
        uint64 batchCode;
        uint48 manufactureDate;
        uint48 expiryDate;
        uint32 packCount;
        uint32 unassignedPacks;
        bool isActive;
        uint256 price;
    }

    /// @notice One pharmacy's holdings of one batch and its latest return request.
    /// @dev Packed into one slot.
    struct PharmacyStock {
        uint32 assigned; // packs currently held; reduced when a return is accepted
        uint32 returnQuantity; // packs in the latest return request
        ReturnStatus status; // state of the latest return request
    }

    /*//////////////////////////////////////////////////////////////
                                STORAGE
    //////////////////////////////////////////////////////////////*/

    /// @notice Longest shelf life a batch can be listed with (10 years).
    uint256 public constant MAX_SHELF_LIFE_DAYS = 3650;

    // slot 0: admin (20 bytes) + batchCount (8 bytes)
    /// @notice Current admin (the manufacturer).
    address public admin;
    /// @notice Number of batches ever listed. Also the code of the newest batch.
    uint64 public batchCount;

    // slot 1: pendingAdmin (20 bytes)
    /// @notice Address nominated as the next admin, or zero if none.
    address public pendingAdmin;

    mapping(uint64 batchCode => Batch) private batches;
    mapping(uint64 batchCode => mapping(address pharmacy => PharmacyStock)) private stock;

    /// @notice Whether an address is an approved pharmacy.
    mapping(address pharmacy => bool) public isPharmacy;

    /*//////////////////////////////////////////////////////////////
                                 EVENTS
    //////////////////////////////////////////////////////////////*/

    event BatchListed(
        uint64 indexed batchCode,
        bytes32 merkleRoot,
        uint32 packCount,
        uint48 expiryDate,
        string name,
        string manufacturer
    );
    event BatchDeListed(uint64 indexed batchCode);
    event PacksAssigned(uint64 indexed batchCode, address indexed pharmacy, uint32 quantity);
    event ReturnRequested(uint64 indexed batchCode, address indexed pharmacy, uint32 quantity);
    event ReturnAccepted(uint64 indexed batchCode, address indexed pharmacy);
    event ReturnRejected(uint64 indexed batchCode, address indexed pharmacy);
    event PharmacyUpdated(address indexed pharmacy, bool allowed);
    event AdminTransferStarted(address indexed currentAdmin, address indexed pendingAdmin);
    event AdminTransferred(address indexed oldAdmin, address indexed newAdmin);

    /*//////////////////////////////////////////////////////////////
                                 ERRORS
    //////////////////////////////////////////////////////////////*/

    error NotAdmin();
    error NotPendingAdmin();
    error NotPharmacy(address account);
    error ZeroAddress();
    error NameRequired();
    error ManufacturerRequired();
    error MerkleRootRequired();
    error PriceMustBeGreaterThanZero();
    error PackCountMustBeGreaterThanZero();
    error QuantityMustBeGreaterThanZero();
    error ShelfLifeMustBeGreaterThanZero();
    error ShelfLifeTooLong(uint256 maxDays);
    error BatchNotFound(uint64 batchCode);
    error BatchNotActive(uint64 batchCode);
    error AlreadyInactive(uint64 batchCode);
    error BatchExpired(uint64 batchCode, uint48 expiryDate);
    error BatchNotExpired(uint64 batchCode, uint48 expiryDate);
    error InsufficientUnassignedPacks(uint32 available);
    error InsufficientStock(uint32 available);
    error NothingToReturn(uint64 batchCode);
    error ReturnAlreadyRequested(uint64 batchCode);
    error NoReturnRequestFound(uint64 batchCode, address pharmacy);

    /*//////////////////////////////////////////////////////////////
                               MODIFIERS
    //////////////////////////////////////////////////////////////*/

    /// @dev Reverts unless the caller is the admin.
    modifier onlyAdmin() {
        if (msg.sender != admin) revert NotAdmin();
        _;
    }

    /// @dev Reverts unless the caller is an approved pharmacy.
    modifier onlyPharmacy() {
        if (!isPharmacy[msg.sender]) revert NotPharmacy(msg.sender);
        _;
    }

    /// @dev Reverts unless `_pharmacy` has a pending return request for `_batchCode`.
    modifier onlyReturnRequest(uint64 _batchCode, address _pharmacy) {
        if (stock[_batchCode][_pharmacy].status != ReturnStatus.Requested) {
            revert NoReturnRequestFound(_batchCode, _pharmacy);
        }
        _;
    }

    /// @dev Reverts if no batch was listed under `_batchCode`.
    modifier batchExists(uint64 _batchCode) {
        if (batches[_batchCode].manufactureDate == 0) revert BatchNotFound(_batchCode);
        _;
    }

    /*//////////////////////////////////////////////////////////////
                              CONSTRUCTOR
    //////////////////////////////////////////////////////////////*/

    /// @notice Sets the deployer as the first admin.
    constructor() {
        admin = msg.sender;
        emit AdminTransferred(address(0), msg.sender);
    }

    /*//////////////////////////////////////////////////////////////
                           ADMIN MANAGEMENT
    //////////////////////////////////////////////////////////////*/

    /// @notice Step 1 of 2: nominate a new admin, who must then call `acceptAdmin`.
    /// @dev Nominating again replaces the pending nomination.
    /// @param _newAdmin The address to nominate.
    function transferAdmin(address _newAdmin) external onlyAdmin {
        if (_newAdmin == address(0)) revert ZeroAddress();
        pendingAdmin = _newAdmin;
        emit AdminTransferStarted(admin, _newAdmin);
    }

    /// @notice Step 2 of 2: the nominated address accepts the admin role.
    function acceptAdmin() external {
        if (msg.sender != pendingAdmin) revert NotPendingAdmin();
        emit AdminTransferred(admin, msg.sender);
        admin = msg.sender;
        delete pendingAdmin;
    }

    /// @notice Approve or revoke a pharmacy.
    /// @dev A revoked pharmacy keeps its holdings but cannot request returns until
    ///      it is approved again.
    /// @param _pharmacy The pharmacy's wallet address.
    /// @param _allowed True to approve, false to revoke.
    function setPharmacy(address _pharmacy, bool _allowed) external onlyAdmin {
        if (_pharmacy == address(0)) revert ZeroAddress();
        isPharmacy[_pharmacy] = _allowed;
        emit PharmacyUpdated(_pharmacy, _allowed);
    }

    /*//////////////////////////////////////////////////////////////
                              BATCH LOGIC
    //////////////////////////////////////////////////////////////*/

    /// @notice List a new batch with a fixed number of packs.
    /// @dev The batch code is assigned by the contract: codes start at 1 and increase by 1.
    /// @param _in The batch details. See `BatchInput`.
    /// @return batchCode The new batch's code (also emitted in `BatchListed`).
    function listBatch(BatchInput calldata _in) external onlyAdmin returns (uint64 batchCode) {
        if (bytes(_in.manufacturer).length == 0) revert ManufacturerRequired();
        if (bytes(_in.name).length == 0) revert NameRequired();
        if (_in.merkleRoot == bytes32(0)) revert MerkleRootRequired();
        if (_in.price == 0) revert PriceMustBeGreaterThanZero();
        if (_in.packCount == 0) revert PackCountMustBeGreaterThanZero();
        if (_in.shelfLifeDays == 0) revert ShelfLifeMustBeGreaterThanZero();
        if (_in.shelfLifeDays > MAX_SHELF_LIFE_DAYS) revert ShelfLifeTooLong(MAX_SHELF_LIFE_DAYS);

        batchCode = ++batchCount;

        uint48 expiry = uint48(block.timestamp + _in.shelfLifeDays * 1 days);

        batches[batchCode] = Batch({
            manufacturer: _in.manufacturer,
            name: _in.name,
            imageHash: _in.imageHash,
            merkleRoot: _in.merkleRoot,
            batchCode: batchCode,
            manufactureDate: uint48(block.timestamp),
            expiryDate: expiry,
            packCount: _in.packCount,
            unassignedPacks: _in.packCount,
            isActive: true,
            price: _in.price
        });

        emit BatchListed(batchCode, _in.merkleRoot, _in.packCount, expiry, _in.name, _in.manufacturer);
    }

    /// @notice Withdraw (recall) a batch. A delisted batch can no longer be assigned to
    ///         pharmacies, and `verifyPack` reports it as inactive.
    /// @dev Does not change `batchCount`: that is the batch-code counter, not a count of
    ///      active batches.
    /// @param _batchCode The batch to delist.
    function deListBatch(uint64 _batchCode) external onlyAdmin batchExists(_batchCode) {
        Batch storage b = batches[_batchCode];
        if (!b.isActive) revert AlreadyInactive(_batchCode);

        b.isActive = false;

        emit BatchDeListed(_batchCode);
    }

    /*//////////////////////////////////////////////////////////////
                           PHARMACY CUSTODY
    //////////////////////////////////////////////////////////////*/

    /// @notice Assign packs from a batch's unassigned pool to an approved pharmacy.
    /// @dev The batch must be active and not expired.
    /// @param _batchCode The batch to assign from.
    /// @param _pharmacy The approved pharmacy receiving the packs.
    /// @param _quantity Number of packs to assign.
    function assignToPharmacy(uint64 _batchCode, address _pharmacy, uint32 _quantity)
        external
        onlyAdmin
        batchExists(_batchCode)
    {
        Batch storage b = batches[_batchCode];

        if (!isPharmacy[_pharmacy]) revert NotPharmacy(_pharmacy);
        if (_quantity == 0) revert QuantityMustBeGreaterThanZero();
        if (!b.isActive) revert BatchNotActive(_batchCode);
        if (block.timestamp > b.expiryDate) revert BatchExpired(_batchCode, b.expiryDate);

        uint32 available = b.unassignedPacks;
        if (_quantity > available) revert InsufficientUnassignedPacks(available);

        b.unassignedPacks = available - _quantity;
        stock[_batchCode][_pharmacy].assigned += _quantity;

        emit PacksAssigned(_batchCode, _pharmacy, _quantity);
    }

    /*//////////////////////////////////////////////////////////////
                             RETURN LOGIC
    //////////////////////////////////////////////////////////////*/

    /// @notice A pharmacy asks the company to take back expired packs of one batch.
    /// @dev Allowed only after the batch expires and while no other request is pending.
    ///      A partial quantity is allowed; the rest can be returned in a later request.
    /// @param _batchCode The expired batch.
    /// @param _quantity Number of packs to return, at most the packs the pharmacy holds.
    function requestReturn(uint64 _batchCode, uint32 _quantity) external onlyPharmacy batchExists(_batchCode) {
        Batch storage b = batches[_batchCode];
        PharmacyStock storage s = stock[_batchCode][msg.sender];

        if (block.timestamp <= b.expiryDate) revert BatchNotExpired(_batchCode, b.expiryDate);
        if (s.status == ReturnStatus.Requested) revert ReturnAlreadyRequested(_batchCode);

        uint32 held = s.assigned;
        if (held == 0) revert NothingToReturn(_batchCode);
        if (_quantity == 0) revert QuantityMustBeGreaterThanZero();
        if (_quantity > held) revert InsufficientStock(held);

        s.returnQuantity = _quantity;
        s.status = ReturnStatus.Requested;

        emit ReturnRequested(_batchCode, msg.sender, _quantity);
    }

    /// @notice The company accepts a pharmacy's pending return. The returned packs are
    ///         removed from the pharmacy's holdings.
    /// @param _batchCode The batch of the return.
    /// @param _pharmacy The pharmacy that requested the return.
    function confirmReturn(uint64 _batchCode, address _pharmacy)
        external
        onlyAdmin
        onlyReturnRequest(_batchCode, _pharmacy)
    {
        PharmacyStock storage s = stock[_batchCode][_pharmacy];

        s.assigned -= s.returnQuantity;
        s.status = ReturnStatus.AcceptedByCompany;

        emit ReturnAccepted(_batchCode, _pharmacy);
    }

    /// @notice The company rejects a pharmacy's pending return. The pharmacy keeps its
    ///         holdings and may request again.
    /// @param _batchCode The batch of the return.
    /// @param _pharmacy The pharmacy that requested the return.
    function rejectReturn(uint64 _batchCode, address _pharmacy)
        external
        onlyAdmin
        onlyReturnRequest(_batchCode, _pharmacy)
    {
        stock[_batchCode][_pharmacy].status = ReturnStatus.Rejected;

        emit ReturnRejected(_batchCode, _pharmacy);
    }

    /*//////////////////////////////////////////////////////////////
                              VERIFICATION
    //////////////////////////////////////////////////////////////*/

    /// @notice Free, wallet-less check of one pack.
    /// @dev Says nothing about whether someone already checked this code; the backend
    ///      tracks that.
    /// @param _batchCode Batch printed on the pack.
    /// @param _serial Public serial printed on the pack.
    /// @param _codeHash keccak256 of the secret under the scratch label (hashed in the browser).
    /// @param _proof Merkle proof for this pack (served by the backend).
    /// @return isRegistered True if the batch exists.
    /// @return isCodeValid True if the serial is in range and the code belongs to the batch.
    /// @return isActive True if the batch has not been delisted.
    /// @return isNotExpired True if the batch is still within its shelf life.
    function verifyPack(uint64 _batchCode, uint32 _serial, bytes32 _codeHash, bytes32[] calldata _proof)
        external
        view
        returns (bool isRegistered, bool isCodeValid, bool isActive, bool isNotExpired)
    {
        Batch storage b = batches[_batchCode];
        if (b.manufactureDate == 0) return (false, false, false, false);

        bytes32 leaf = keccak256(bytes.concat(keccak256(abi.encode(_serial, _codeHash))));
        bool valid = _serial < b.packCount && MerkleProof.verifyCalldata(_proof, b.merkleRoot, leaf);

        return (true, valid, b.isActive, block.timestamp <= b.expiryDate);
    }

    /*//////////////////////////////////////////////////////////////
                                 VIEWS
    //////////////////////////////////////////////////////////////*/

    /// @notice Full record of one batch.
    /// @param _batchCode The batch to read.
    /// @return The batch record; empty (manufactureDate == 0) if the code is unknown.
    function getBatch(uint64 _batchCode) external view returns (Batch memory) {
        return batches[_batchCode];
    }

    /// @notice Page through batches in listing order, oldest first.
    /// @dev Returns at most 50 batches per call. Returns an empty array when `_from` is 0
    ///      or past the newest batch, or when `_limit` is 0.
    /// @param _from First batch code to return (codes start at 1).
    /// @param _limit Maximum number of batches to return.
    /// @return result The batch records; each one includes its `batchCode`.
    function getBatches(uint64 _from, uint64 _limit) external view returns (Batch[] memory result) {
        uint64 total = batchCount;
        if (_limit > 50) _limit = 50;
        if (_from == 0 || _from > total || _limit == 0) return result;

        uint64 end = _from + _limit - 1;
        if (end > total) end = total;
        uint64 n = end - _from + 1;

        result = new Batch[](n);
        for (uint64 i = 0; i < n; ++i) {
            result[i] = batches[_from + i];
        }
    }

    /// @notice One pharmacy's holdings of one batch and its latest return request.
    /// @param _batchCode The batch to read.
    /// @param _pharmacy The pharmacy to read.
    /// @return The holdings record; all zero if the pharmacy never received this batch.
    function getPharmacyStock(uint64 _batchCode, address _pharmacy) external view returns (PharmacyStock memory) {
        return stock[_batchCode][_pharmacy];
    }
}
