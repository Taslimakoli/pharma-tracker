import {
  createUseReadContract,
  createUseWriteContract,
  createUseSimulateContract,
  createUseWatchContractEvent,
} from 'wagmi/codegen'

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// PharmaTracker
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

export const pharmaTrackerAbi = [
  { type: 'constructor', inputs: [], stateMutability: 'nonpayable' },
  {
    type: 'error',
    inputs: [{ name: 'batchCode', internalType: 'uint64', type: 'uint64' }],
    name: 'AlreadyInactive',
  },
  {
    type: 'error',
    inputs: [
      { name: 'batchCode', internalType: 'uint64', type: 'uint64' },
      { name: 'expiryDate', internalType: 'uint48', type: 'uint48' },
    ],
    name: 'BatchExpired',
  },
  {
    type: 'error',
    inputs: [{ name: 'batchCode', internalType: 'uint64', type: 'uint64' }],
    name: 'BatchNotActive',
  },
  {
    type: 'error',
    inputs: [
      { name: 'batchCode', internalType: 'uint64', type: 'uint64' },
      { name: 'expiryDate', internalType: 'uint48', type: 'uint48' },
    ],
    name: 'BatchNotExpired',
  },
  {
    type: 'error',
    inputs: [{ name: 'batchCode', internalType: 'uint64', type: 'uint64' }],
    name: 'BatchNotFound',
  },
  {
    type: 'error',
    inputs: [{ name: 'available', internalType: 'uint32', type: 'uint32' }],
    name: 'InsufficientStock',
  },
  {
    type: 'error',
    inputs: [{ name: 'available', internalType: 'uint32', type: 'uint32' }],
    name: 'InsufficientUnassignedPacks',
  },
  { type: 'error', inputs: [], name: 'ManufacturerRequired' },
  { type: 'error', inputs: [], name: 'MerkleRootRequired' },
  { type: 'error', inputs: [], name: 'NameRequired' },
  {
    type: 'error',
    inputs: [
      { name: 'batchCode', internalType: 'uint64', type: 'uint64' },
      { name: 'pharmacy', internalType: 'address', type: 'address' },
    ],
    name: 'NoReturnRequestFound',
  },
  { type: 'error', inputs: [], name: 'NotAdmin' },
  { type: 'error', inputs: [], name: 'NotPendingAdmin' },
  {
    type: 'error',
    inputs: [{ name: 'account', internalType: 'address', type: 'address' }],
    name: 'NotPharmacy',
  },
  {
    type: 'error',
    inputs: [{ name: 'batchCode', internalType: 'uint64', type: 'uint64' }],
    name: 'NothingToReturn',
  },
  { type: 'error', inputs: [], name: 'PackCountMustBeGreaterThanZero' },
  { type: 'error', inputs: [], name: 'PriceMustBeGreaterThanZero' },
  { type: 'error', inputs: [], name: 'QuantityMustBeGreaterThanZero' },
  {
    type: 'error',
    inputs: [{ name: 'batchCode', internalType: 'uint64', type: 'uint64' }],
    name: 'ReturnAlreadyRequested',
  },
  { type: 'error', inputs: [], name: 'ShelfLifeMustBeGreaterThanZero' },
  {
    type: 'error',
    inputs: [{ name: 'maxDays', internalType: 'uint256', type: 'uint256' }],
    name: 'ShelfLifeTooLong',
  },
  { type: 'error', inputs: [], name: 'ZeroAddress' },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'currentAdmin',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'pendingAdmin',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'AdminTransferStarted',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'oldAdmin',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'newAdmin',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'AdminTransferred',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'batchCode',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
    ],
    name: 'BatchDeListed',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'batchCode',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'merkleRoot',
        internalType: 'bytes32',
        type: 'bytes32',
        indexed: false,
      },
      {
        name: 'packCount',
        internalType: 'uint32',
        type: 'uint32',
        indexed: false,
      },
      {
        name: 'expiryDate',
        internalType: 'uint48',
        type: 'uint48',
        indexed: false,
      },
      { name: 'name', internalType: 'string', type: 'string', indexed: false },
      {
        name: 'manufacturer',
        internalType: 'string',
        type: 'string',
        indexed: false,
      },
    ],
    name: 'BatchListed',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'batchCode',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'pharmacy',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'quantity',
        internalType: 'uint32',
        type: 'uint32',
        indexed: false,
      },
    ],
    name: 'PacksAssigned',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'pharmacy',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      { name: 'allowed', internalType: 'bool', type: 'bool', indexed: false },
    ],
    name: 'PharmacyUpdated',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'batchCode',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'pharmacy',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'ReturnAccepted',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'batchCode',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'pharmacy',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
    ],
    name: 'ReturnRejected',
  },
  {
    type: 'event',
    anonymous: false,
    inputs: [
      {
        name: 'batchCode',
        internalType: 'uint64',
        type: 'uint64',
        indexed: true,
      },
      {
        name: 'pharmacy',
        internalType: 'address',
        type: 'address',
        indexed: true,
      },
      {
        name: 'quantity',
        internalType: 'uint32',
        type: 'uint32',
        indexed: false,
      },
    ],
    name: 'ReturnRequested',
  },
  {
    type: 'function',
    inputs: [],
    name: 'MAX_SHELF_LIFE_DAYS',
    outputs: [{ name: '', internalType: 'uint256', type: 'uint256' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [],
    name: 'acceptAdmin',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'admin',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: '_batchCode', internalType: 'uint64', type: 'uint64' },
      { name: '_pharmacy', internalType: 'address', type: 'address' },
      { name: '_quantity', internalType: 'uint32', type: 'uint32' },
    ],
    name: 'assignToPharmacy',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'batchCount',
    outputs: [{ name: '', internalType: 'uint64', type: 'uint64' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: '_batchCode', internalType: 'uint64', type: 'uint64' },
      { name: '_pharmacy', internalType: 'address', type: 'address' },
    ],
    name: 'confirmReturn',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: '_batchCode', internalType: 'uint64', type: 'uint64' }],
    name: 'deListBatch',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: '_batchCode', internalType: 'uint64', type: 'uint64' }],
    name: 'getBatch',
    outputs: [
      {
        name: '',
        internalType: 'struct PharmaTracker.Batch',
        type: 'tuple',
        components: [
          { name: 'manufacturer', internalType: 'string', type: 'string' },
          { name: 'name', internalType: 'string', type: 'string' },
          { name: 'imageHash', internalType: 'bytes32', type: 'bytes32' },
          { name: 'merkleRoot', internalType: 'bytes32', type: 'bytes32' },
          { name: 'batchCode', internalType: 'uint64', type: 'uint64' },
          { name: 'manufactureDate', internalType: 'uint48', type: 'uint48' },
          { name: 'expiryDate', internalType: 'uint48', type: 'uint48' },
          { name: 'packCount', internalType: 'uint32', type: 'uint32' },
          { name: 'unassignedPacks', internalType: 'uint32', type: 'uint32' },
          { name: 'isActive', internalType: 'bool', type: 'bool' },
          { name: 'price', internalType: 'uint256', type: 'uint256' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: '_from', internalType: 'uint64', type: 'uint64' },
      { name: '_limit', internalType: 'uint64', type: 'uint64' },
    ],
    name: 'getBatches',
    outputs: [
      {
        name: 'result',
        internalType: 'struct PharmaTracker.Batch[]',
        type: 'tuple[]',
        components: [
          { name: 'manufacturer', internalType: 'string', type: 'string' },
          { name: 'name', internalType: 'string', type: 'string' },
          { name: 'imageHash', internalType: 'bytes32', type: 'bytes32' },
          { name: 'merkleRoot', internalType: 'bytes32', type: 'bytes32' },
          { name: 'batchCode', internalType: 'uint64', type: 'uint64' },
          { name: 'manufactureDate', internalType: 'uint48', type: 'uint48' },
          { name: 'expiryDate', internalType: 'uint48', type: 'uint48' },
          { name: 'packCount', internalType: 'uint32', type: 'uint32' },
          { name: 'unassignedPacks', internalType: 'uint32', type: 'uint32' },
          { name: 'isActive', internalType: 'bool', type: 'bool' },
          { name: 'price', internalType: 'uint256', type: 'uint256' },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: '_batchCode', internalType: 'uint64', type: 'uint64' },
      { name: '_pharmacy', internalType: 'address', type: 'address' },
    ],
    name: 'getPharmacyStock',
    outputs: [
      {
        name: '',
        internalType: 'struct PharmaTracker.PharmacyStock',
        type: 'tuple',
        components: [
          { name: 'assigned', internalType: 'uint32', type: 'uint32' },
          { name: 'returnQuantity', internalType: 'uint32', type: 'uint32' },
          {
            name: 'status',
            internalType: 'enum PharmaTracker.ReturnStatus',
            type: 'uint8',
          },
        ],
      },
    ],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [{ name: 'pharmacy', internalType: 'address', type: 'address' }],
    name: 'isPharmacy',
    outputs: [{ name: '', internalType: 'bool', type: 'bool' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      {
        name: '_in',
        internalType: 'struct PharmaTracker.BatchInput',
        type: 'tuple',
        components: [
          { name: 'manufacturer', internalType: 'string', type: 'string' },
          { name: 'name', internalType: 'string', type: 'string' },
          { name: 'imageHash', internalType: 'bytes32', type: 'bytes32' },
          { name: 'merkleRoot', internalType: 'bytes32', type: 'bytes32' },
          { name: 'shelfLifeDays', internalType: 'uint256', type: 'uint256' },
          { name: 'price', internalType: 'uint256', type: 'uint256' },
          { name: 'packCount', internalType: 'uint32', type: 'uint32' },
        ],
      },
    ],
    name: 'listBatch',
    outputs: [{ name: 'batchCode', internalType: 'uint64', type: 'uint64' }],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [],
    name: 'pendingAdmin',
    outputs: [{ name: '', internalType: 'address', type: 'address' }],
    stateMutability: 'view',
  },
  {
    type: 'function',
    inputs: [
      { name: '_batchCode', internalType: 'uint64', type: 'uint64' },
      { name: '_pharmacy', internalType: 'address', type: 'address' },
    ],
    name: 'rejectReturn',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: '_batchCode', internalType: 'uint64', type: 'uint64' },
      { name: '_quantity', internalType: 'uint32', type: 'uint32' },
    ],
    name: 'requestReturn',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: '_pharmacy', internalType: 'address', type: 'address' },
      { name: '_allowed', internalType: 'bool', type: 'bool' },
    ],
    name: 'setPharmacy',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [{ name: '_newAdmin', internalType: 'address', type: 'address' }],
    name: 'transferAdmin',
    outputs: [],
    stateMutability: 'nonpayable',
  },
  {
    type: 'function',
    inputs: [
      { name: '_batchCode', internalType: 'uint64', type: 'uint64' },
      { name: '_serial', internalType: 'uint32', type: 'uint32' },
      { name: '_codeHash', internalType: 'bytes32', type: 'bytes32' },
      { name: '_proof', internalType: 'bytes32[]', type: 'bytes32[]' },
    ],
    name: 'verifyPack',
    outputs: [
      { name: 'isRegistered', internalType: 'bool', type: 'bool' },
      { name: 'isCodeValid', internalType: 'bool', type: 'bool' },
      { name: 'isActive', internalType: 'bool', type: 'bool' },
      { name: 'isNotExpired', internalType: 'bool', type: 'bool' },
    ],
    stateMutability: 'view',
  },
] as const

//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////
// React
//////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////////

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link pharmaTrackerAbi}__
 */
export const useReadPharmaTracker = /*#__PURE__*/ createUseReadContract({
  abi: pharmaTrackerAbi,
})

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"MAX_SHELF_LIFE_DAYS"`
 */
export const useReadPharmaTrackerMaxShelfLifeDays =
  /*#__PURE__*/ createUseReadContract({
    abi: pharmaTrackerAbi,
    functionName: 'MAX_SHELF_LIFE_DAYS',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"admin"`
 */
export const useReadPharmaTrackerAdmin = /*#__PURE__*/ createUseReadContract({
  abi: pharmaTrackerAbi,
  functionName: 'admin',
})

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"batchCount"`
 */
export const useReadPharmaTrackerBatchCount =
  /*#__PURE__*/ createUseReadContract({
    abi: pharmaTrackerAbi,
    functionName: 'batchCount',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"getBatch"`
 */
export const useReadPharmaTrackerGetBatch = /*#__PURE__*/ createUseReadContract(
  { abi: pharmaTrackerAbi, functionName: 'getBatch' },
)

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"getBatches"`
 */
export const useReadPharmaTrackerGetBatches =
  /*#__PURE__*/ createUseReadContract({
    abi: pharmaTrackerAbi,
    functionName: 'getBatches',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"getPharmacyStock"`
 */
export const useReadPharmaTrackerGetPharmacyStock =
  /*#__PURE__*/ createUseReadContract({
    abi: pharmaTrackerAbi,
    functionName: 'getPharmacyStock',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"isPharmacy"`
 */
export const useReadPharmaTrackerIsPharmacy =
  /*#__PURE__*/ createUseReadContract({
    abi: pharmaTrackerAbi,
    functionName: 'isPharmacy',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"pendingAdmin"`
 */
export const useReadPharmaTrackerPendingAdmin =
  /*#__PURE__*/ createUseReadContract({
    abi: pharmaTrackerAbi,
    functionName: 'pendingAdmin',
  })

/**
 * Wraps __{@link useReadContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"verifyPack"`
 */
export const useReadPharmaTrackerVerifyPack =
  /*#__PURE__*/ createUseReadContract({
    abi: pharmaTrackerAbi,
    functionName: 'verifyPack',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link pharmaTrackerAbi}__
 */
export const useWritePharmaTracker = /*#__PURE__*/ createUseWriteContract({
  abi: pharmaTrackerAbi,
})

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"acceptAdmin"`
 */
export const useWritePharmaTrackerAcceptAdmin =
  /*#__PURE__*/ createUseWriteContract({
    abi: pharmaTrackerAbi,
    functionName: 'acceptAdmin',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"assignToPharmacy"`
 */
export const useWritePharmaTrackerAssignToPharmacy =
  /*#__PURE__*/ createUseWriteContract({
    abi: pharmaTrackerAbi,
    functionName: 'assignToPharmacy',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"confirmReturn"`
 */
export const useWritePharmaTrackerConfirmReturn =
  /*#__PURE__*/ createUseWriteContract({
    abi: pharmaTrackerAbi,
    functionName: 'confirmReturn',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"deListBatch"`
 */
export const useWritePharmaTrackerDeListBatch =
  /*#__PURE__*/ createUseWriteContract({
    abi: pharmaTrackerAbi,
    functionName: 'deListBatch',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"listBatch"`
 */
export const useWritePharmaTrackerListBatch =
  /*#__PURE__*/ createUseWriteContract({
    abi: pharmaTrackerAbi,
    functionName: 'listBatch',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"rejectReturn"`
 */
export const useWritePharmaTrackerRejectReturn =
  /*#__PURE__*/ createUseWriteContract({
    abi: pharmaTrackerAbi,
    functionName: 'rejectReturn',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"requestReturn"`
 */
export const useWritePharmaTrackerRequestReturn =
  /*#__PURE__*/ createUseWriteContract({
    abi: pharmaTrackerAbi,
    functionName: 'requestReturn',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"setPharmacy"`
 */
export const useWritePharmaTrackerSetPharmacy =
  /*#__PURE__*/ createUseWriteContract({
    abi: pharmaTrackerAbi,
    functionName: 'setPharmacy',
  })

/**
 * Wraps __{@link useWriteContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"transferAdmin"`
 */
export const useWritePharmaTrackerTransferAdmin =
  /*#__PURE__*/ createUseWriteContract({
    abi: pharmaTrackerAbi,
    functionName: 'transferAdmin',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link pharmaTrackerAbi}__
 */
export const useSimulatePharmaTracker = /*#__PURE__*/ createUseSimulateContract(
  { abi: pharmaTrackerAbi },
)

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"acceptAdmin"`
 */
export const useSimulatePharmaTrackerAcceptAdmin =
  /*#__PURE__*/ createUseSimulateContract({
    abi: pharmaTrackerAbi,
    functionName: 'acceptAdmin',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"assignToPharmacy"`
 */
export const useSimulatePharmaTrackerAssignToPharmacy =
  /*#__PURE__*/ createUseSimulateContract({
    abi: pharmaTrackerAbi,
    functionName: 'assignToPharmacy',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"confirmReturn"`
 */
export const useSimulatePharmaTrackerConfirmReturn =
  /*#__PURE__*/ createUseSimulateContract({
    abi: pharmaTrackerAbi,
    functionName: 'confirmReturn',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"deListBatch"`
 */
export const useSimulatePharmaTrackerDeListBatch =
  /*#__PURE__*/ createUseSimulateContract({
    abi: pharmaTrackerAbi,
    functionName: 'deListBatch',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"listBatch"`
 */
export const useSimulatePharmaTrackerListBatch =
  /*#__PURE__*/ createUseSimulateContract({
    abi: pharmaTrackerAbi,
    functionName: 'listBatch',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"rejectReturn"`
 */
export const useSimulatePharmaTrackerRejectReturn =
  /*#__PURE__*/ createUseSimulateContract({
    abi: pharmaTrackerAbi,
    functionName: 'rejectReturn',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"requestReturn"`
 */
export const useSimulatePharmaTrackerRequestReturn =
  /*#__PURE__*/ createUseSimulateContract({
    abi: pharmaTrackerAbi,
    functionName: 'requestReturn',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"setPharmacy"`
 */
export const useSimulatePharmaTrackerSetPharmacy =
  /*#__PURE__*/ createUseSimulateContract({
    abi: pharmaTrackerAbi,
    functionName: 'setPharmacy',
  })

/**
 * Wraps __{@link useSimulateContract}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `functionName` set to `"transferAdmin"`
 */
export const useSimulatePharmaTrackerTransferAdmin =
  /*#__PURE__*/ createUseSimulateContract({
    abi: pharmaTrackerAbi,
    functionName: 'transferAdmin',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link pharmaTrackerAbi}__
 */
export const useWatchPharmaTrackerEvent =
  /*#__PURE__*/ createUseWatchContractEvent({ abi: pharmaTrackerAbi })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `eventName` set to `"AdminTransferStarted"`
 */
export const useWatchPharmaTrackerAdminTransferStartedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: pharmaTrackerAbi,
    eventName: 'AdminTransferStarted',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `eventName` set to `"AdminTransferred"`
 */
export const useWatchPharmaTrackerAdminTransferredEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: pharmaTrackerAbi,
    eventName: 'AdminTransferred',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `eventName` set to `"BatchDeListed"`
 */
export const useWatchPharmaTrackerBatchDeListedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: pharmaTrackerAbi,
    eventName: 'BatchDeListed',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `eventName` set to `"BatchListed"`
 */
export const useWatchPharmaTrackerBatchListedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: pharmaTrackerAbi,
    eventName: 'BatchListed',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `eventName` set to `"PacksAssigned"`
 */
export const useWatchPharmaTrackerPacksAssignedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: pharmaTrackerAbi,
    eventName: 'PacksAssigned',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `eventName` set to `"PharmacyUpdated"`
 */
export const useWatchPharmaTrackerPharmacyUpdatedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: pharmaTrackerAbi,
    eventName: 'PharmacyUpdated',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `eventName` set to `"ReturnAccepted"`
 */
export const useWatchPharmaTrackerReturnAcceptedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: pharmaTrackerAbi,
    eventName: 'ReturnAccepted',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `eventName` set to `"ReturnRejected"`
 */
export const useWatchPharmaTrackerReturnRejectedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: pharmaTrackerAbi,
    eventName: 'ReturnRejected',
  })

/**
 * Wraps __{@link useWatchContractEvent}__ with `abi` set to __{@link pharmaTrackerAbi}__ and `eventName` set to `"ReturnRequested"`
 */
export const useWatchPharmaTrackerReturnRequestedEvent =
  /*#__PURE__*/ createUseWatchContractEvent({
    abi: pharmaTrackerAbi,
    eventName: 'ReturnRequested',
  })
