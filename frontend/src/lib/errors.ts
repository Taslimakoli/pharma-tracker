import {
  BaseError,
  ContractFunctionRevertedError,
  ContractFunctionZeroDataError,
  HttpRequestError,
  InsufficientFundsError,
  UserRejectedRequestError,
  type ContractErrorArgs,
  type ContractErrorName,
} from "viem";
import { pharmaTrackerAbi } from "@/generated";
import { formatBatchCode } from "./packId";
import { formatChainDate } from "./format";

type Abi = typeof pharmaTrackerAbi;
type ErrorName = ContractErrorName<Abi>;

/**
 * A friendly message for every custom error in the PharmaTracker ABI.
 * The mapped type makes the compiler fail if the contract gains an error
 * that has no message here.
 */
const CONTRACT_ERROR_MESSAGES: { [K in ErrorName]: (args: ContractErrorArgs<Abi, K>) => string } = {
  NotAdmin: () => "Only the company admin wallet can do this.",
  NotPendingAdmin: () => "Only the nominated wallet can accept the admin role.",
  NotPharmacy: ([account]) => `${account} is not an approved pharmacy.`,
  ZeroAddress: () => "The zero address is not allowed.",
  NameRequired: () => "A product name is required.",
  ManufacturerRequired: () => "A manufacturer name is required.",
  MerkleRootRequired: () => "The pack-code Merkle root is missing.",
  PriceMustBeGreaterThanZero: () => "The price per pack must be greater than zero.",
  PackCountMustBeGreaterThanZero: () => "The batch must contain at least one pack.",
  QuantityMustBeGreaterThanZero: () => "Enter a quantity of at least 1 pack.",
  ShelfLifeMustBeGreaterThanZero: () => "Shelf life must be at least 1 day.",
  ShelfLifeTooLong: ([maxDays]) => `Shelf life cannot exceed ${maxDays.toString()} days.`,
  BatchNotFound: ([batchCode]) => `Batch ${formatBatchCode(batchCode)} does not exist.`,
  BatchNotActive: ([batchCode]) => `Batch ${formatBatchCode(batchCode)} has been recalled and cannot be assigned.`,
  AlreadyInactive: ([batchCode]) => `Batch ${formatBatchCode(batchCode)} is already recalled.`,
  BatchExpired: ([batchCode, expiry]) =>
    `Batch ${formatBatchCode(batchCode)} expired on ${formatChainDate(expiry)} and cannot be assigned.`,
  BatchNotExpired: ([batchCode, expiry]) =>
    `Batch ${formatBatchCode(batchCode)} has not expired yet. Returns open after ${formatChainDate(expiry)}.`,
  InsufficientUnassignedPacks: ([available]) => `Only ${available} unassigned packs are left in this batch.`,
  InsufficientStock: ([available]) => `You only hold ${available} packs of this batch.`,
  NothingToReturn: ([batchCode]) => `You hold no packs of batch ${formatBatchCode(batchCode)}.`,
  ReturnAlreadyRequested: ([batchCode]) =>
    `A return for batch ${formatBatchCode(batchCode)} is already waiting for the company's decision.`,
  NoReturnRequestFound: ([batchCode]) => `There is no pending return request for batch ${formatBatchCode(batchCode)}.`,
};

function isKnownError(name: string): name is ErrorName {
  return Object.prototype.hasOwnProperty.call(CONTRACT_ERROR_MESSAGES, name);
}

function describeContractError(name: ErrorName, args: readonly unknown[]): string {
  const fn = CONTRACT_ERROR_MESSAGES[name] as unknown as (a: readonly unknown[]) => string;
  return fn(args);
}

/** Turns any wallet / RPC / contract error into one human sentence. */
export function friendlyError(error: unknown): string {
  if (error instanceof BaseError) {
    const reverted = error.walk((e) => e instanceof ContractFunctionRevertedError);
    if (reverted instanceof ContractFunctionRevertedError) {
      const name = reverted.data?.errorName;
      if (name && isKnownError(name)) return describeContractError(name, reverted.data?.args ?? []);
      if (reverted.reason) return reverted.reason;
    }
    if (error.walk((e) => e instanceof UserRejectedRequestError)) {
      return "You cancelled the request in your wallet.";
    }
    if (error.walk((e) => e instanceof InsufficientFundsError)) {
      return "This wallet does not have enough ETH to pay for gas.";
    }
    return error.shortMessage || error.message;
  }
  if (error instanceof Error) return error.message;
  return "Something went wrong. Please try again.";
}

/** Explains why the contract could not be read at all, with the fix. */
export function describeConnectionError(error: unknown, ctx: { rpcUrl: string; contract: string; chainName: string }): {
  title: string;
  steps: string[];
} {
  if (error instanceof BaseError && error.walk((e) => e instanceof ContractFunctionZeroDataError)) {
    return {
      title: `No PharmaTracker contract was found at ${ctx.contract} on ${ctx.chainName}.`,
      steps: [
        "Deploy the contract: in blockchain/, run npx hardhat run scripts/deploy.js --network localhost",
        "Copy the printed address into NEXT_PUBLIC_CONTRACT_ADDRESS in frontend/.env",
        "Restart npm run dev so the new address is picked up",
      ],
    };
  }
  if (error instanceof BaseError && error.walk((e) => e instanceof HttpRequestError)) {
    return {
      title: `The blockchain node at ${ctx.rpcUrl} is not reachable.`,
      steps: [
        "Start the local node: in blockchain/, run npx hardhat node (keep it running)",
        "Deploy the contract in a second terminal: npx hardhat run scripts/deploy.js --network localhost",
        "If you restarted the node, also run npm run db:reset in frontend/",
      ],
    };
  }
  return { title: friendlyError(error), steps: ["Check NEXT_PUBLIC_RPC_URL and NEXT_PUBLIC_CONTRACT_ADDRESS in frontend/.env"] };
}
