import type { Address, ContractFunctionReturnType } from "viem";
import { pharmaTrackerAbi } from "@/generated";
import { nowSeconds } from "./format";
import { publicClient } from "./viemClient";

type Abi = typeof pharmaTrackerAbi;

export type Batch = ContractFunctionReturnType<Abi, "view", "getBatch">;
export type PharmacyStock = ContractFunctionReturnType<Abi, "view", "getPharmacyStock">;
export type BatchStatus = "active" | "recalled" | "expired";

export const ReturnStatus = { None: 0, Requested: 1, AcceptedByCompany: 2, Rejected: 3 } as const;
export const RETURN_STATUS_LABEL: Record<number, string> = {
  0: "None",
  1: "Requested",
  2: "Accepted by company",
  3: "Rejected",
};

export const PAGE_SIZE = 50n;

/** Recalled wins over expired: a delisted batch is never shown as merely expired. */
export function batchStatus(b: Pick<Batch, "isActive" | "expiryDate">, now = nowSeconds()): BatchStatus {
  if (!b.isActive) return "recalled";
  if (now > b.expiryDate) return "expired";
  return "active";
}

export function batchExists(b: Pick<Batch, "manufactureDate">): boolean {
  return b.manufactureDate !== 0;
}

/** Reads every batch via getBatches(from, 50) paging, oldest first. */
export async function fetchAllBatches(address: Address): Promise<Batch[]> {
  const total = await publicClient.readContract({ address, abi: pharmaTrackerAbi, functionName: "batchCount" });
  const pages: Promise<readonly Batch[]>[] = [];
  for (let from = 1n; from <= total; from += PAGE_SIZE) {
    pages.push(
      publicClient.readContract({
        address,
        abi: pharmaTrackerAbi,
        functionName: "getBatches",
        args: [from, PAGE_SIZE],
      }),
    );
  }
  return (await Promise.all(pages)).flat();
}

export async function fetchBatch(address: Address, batchCode: bigint): Promise<Batch> {
  return publicClient.readContract({ address, abi: pharmaTrackerAbi, functionName: "getBatch", args: [batchCode] });
}
