// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

 contract PharmaTracker{
    address public admin;

    enum ReturnStatus{
        None,
        Requested,
        AccpetedByCompany
    }

    struct Medicine{
        string manufacturer;
        string name;
        uint256 batchCode;
        uint256 manufactureDate;
        uint256 expiryDate;
        uint price;
        bool isActive;
        bool isRegistered;
        bytes32 itemHash;
    }

    struct ExpiredReturn{
        bytes32 itemHash;
        uint256 batchCode;
        address pharmacyAddress;
        ReturnStatus status;
    }
    uint256 public medCount;

    mapping(bytes32 => Medicine) private medicines;
    mapping(uint256 => bool) public usedBatchCodes;
    mapping(uint256 => ExpiredReturn) private expiredReturns;

    event MedListed(
        string indexed  name,
        uint256 indexed batchCode,
        string manufacturer
       
    );

    event MedDeListed(
        string indexed  name,
        uint256 indexed batchCode
       
    );

    event ProductAuthencity(
        string indexed name,
        uint256 indexed batchCode,
        uint256 manufactureDate,
        string indexed expiryDate,
        bool isActive
    );

    event ExpiryChecked(
        string indexed name,
        uint256 indexed batchCode,
        uint256 manufactureDate,
        string indexed expiryDate,
        bool isActive
    );

    event ReturnRequested(
        uint256 indexed batchCode, 
        address indexed pharmacy
    );

    event ReturnAccepted(
        uint256 indexed batchCode
    );

    constructor() {
        admin = msg.sender;
    }

    modifier onlyAdmin(){
        require(admin == msg.sender, "you are not admin");
        _;
    }

    modifier medExists(uint256 _batchCode){
    require(_batchCode != 0, "medicine Not Found");
        _;
    }

    function listMedicine(string memory _manufacturer, string memory _name, uint256 _batchCode, uint256 _expiryDate, uint _price, string memory _secretSalt)external onlyAdmin(){
        require(_price > 0, "price must be greater than zero(0)");
        require(bytes(_name).length != 0, "name required");
        require(!usedBatchCodes[_batchCode] && _batchCode != 0, "batchCode already exits");

        usedBatchCodes[_batchCode] = true;

        medCount += 1;

        uint256 expiry = block.timestamp + (_expiryDate * 1 days);

        bytes32 uniqueHash = generateHash(_batchCode, _name, _secretSalt);

        medicines[uniqueHash] = Medicine({
            manufacturer: _manufacturer,
            name: _name,
            batchCode: _batchCode,
            manufactureDate: block.timestamp,
            expiryDate: expiry,
            price: _price,
            isActive: true,
            isRegistered: true,
            itemHash: uniqueHash     
        });

        emit MedListed(_name, _batchCode, _manufacturer);
    }

    function deListMedicine(bytes32 _itemHash, uint256 _batchCode, string memory _name) external onlyAdmin() medExists(_batchCode){
        Medicine storage m = medicines[_itemHash];
        require(m.isActive == true, "already inactive");
        medCount -= 1;

        m.isActive = false;

        emit MedDeListed(_name, _batchCode);
    }

    function authencityVerification(bytes32 _itemHash, uint256 _batchCode) external view returns(bool isRegistered, bool isBatchMatched, bool isValidAndNotExpired){
        Medicine storage m = medicines[_itemHash];

        require(m.isRegistered, "med is not registered");

        bool batchMatched = (m.batchCode == _batchCode);

        bool notExpired = (block.timestamp <= m.expiryDate);
        
        return (true, batchMatched, notExpired);

    }

    function expireMeds(bytes32 _itemHash) external {
        Medicine storage m = medicines[_itemHash];
        
        require(m.isRegistered, "not registerd");
        require(block.timestamp > m.expiryDate, "medicine is not expired yet");
        require(expiredReturns[m.batchCode].status == ReturnStatus.None,"already requested");

        expiredReturns[m.batchCode] = ExpiredReturn({
            itemHash: _itemHash,
            batchCode: m.batchCode,
            pharmacyAddress: msg.sender,
            status: ReturnStatus.Requested
        });

        emit ReturnRequested(m.batchCode, msg.sender);

    }

    function confirmReturnByCompany(uint256 _batchCode) external onlyAdmin() {
        require(expiredReturns[_batchCode].status == ReturnStatus.Requested,"no return request found");

        expiredReturns[_batchCode].status = ReturnStatus.AccpetedByCompany;
        medCount -= 1;

        emit ReturnAccepted(_batchCode);
    }

    function generateHash(uint256 _batchId, string memory _name, string memory _secretSalt) public pure returns (bytes32) {
        return keccak256(abi.encodePacked(_batchId, _name, _secretSalt));
    }

    function getMedList(bytes32 _itemHash) external view returns(Medicine memory){
        return medicines[_itemHash];
    }
    function getExpireMed(uint256 _batchCode) external view returns(ExpiredReturn memory){
        return expiredReturns[_batchCode];
    }


 }