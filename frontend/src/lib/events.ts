import type { Address } from "viem";
import { pharmaTrackerAbi } from "@/generated";
import { appConfig } from "./config";
import { publicClient } from "./viemClient";

/**
 * Scans [deployBlock, latest] in chunks. When the RPC rejects a range
 * (common on hosted providers), the chunk is halved and retried.
 */
async function scanLogs<T>(fetchRange: (fromBlock: bigint, toBlock: bigint) => Promise<T[]>): Promise<T[]> {
  // cacheTime: 0 -> never reuse viem's cached block number, or a scan right after
  // a transaction would stop one block short and miss the event it just emitted.
  const latest = await publicClient.getBlockNumber({ cacheTime: 0 });
  const out: T[] = [];
  let chunk = appConfig.logChunkSize > 0n ? appConfig.logChunkSize : 50_000n;
  let from = appConfig.deployBlock;
  while (from <= latest) {
    const to = from + chunk - 1n > latest ? latest : from + chunk - 1n;
    try {
      out.push(...(await fetchRange(from, to)));
      from = to + 1n;
    } catch (err) {
      if (chunk <= 1n) throw err;
      chunk = chunk / 2n;
    }
  }
  return out;
}

export interface PharmacyEntry {
  address: Address;
  allowed: boolean;
}

/** Replays PharmacyUpdated in order; the last event per address is its current state. */
export async function fetchPharmacies(contract: Address): Promise<PharmacyEntry[]> {
  const logs = await scanLogs((fromBlock, toBlock) =>
    publicClient.getContractEvents({
      address: contract,
      abi: pharmaTrackerAbi,
      eventName: "PharmacyUpdated",
      fromBlock,
      toBlock,
      strict: true,
    }),
  );
  const state = new Map<Address, boolean>();
  for (const log of logs) state.set(log.args.pharmacy, log.args.allowed);
  return [...state.entries()].map(([address, allowed]) => ({ address, allowed }));
}

/** Distinct batch codes a pharmacy has ever received. */
export async function fetchAssignedBatchCodes(contract: Address, pharmacy: Address): Promise<bigint[]> {
  const logs = await scanLogs((fromBlock, toBlock) =>
    publicClient.getContractEvents({
      address: contract,
      abi: pharmaTrackerAbi,
      eventName: "PacksAssigned",
      args: { pharmacy },
      fromBlock,
      toBlock,
      strict: true,
    }),
  );
  return [...new Set(logs.map((l) => l.args.batchCode))].sort((a, b) => (a < b ? -1 : 1));
}

/** Distinct (batch, pharmacy) pairs that ever requested a return. */
export async function fetchReturnRequestPairs(contract: Address): Promise<{ batchCode: bigint; pharmacy: Address }[]> {
  const logs = await scanLogs((fromBlock, toBlock) =>
    publicClient.getContractEvents({
      address: contract,
      abi: pharmaTrackerAbi,
      eventName: "ReturnRequested",
      fromBlock,
      toBlock,
      strict: true,
    }),
  );
  const seen = new Map<string, { batchCode: bigint; pharmacy: Address }>();
  for (const l of logs) {
    seen.set(`${l.args.batchCode}-${l.args.pharmacy}`, { batchCode: l.args.batchCode, pharmacy: l.args.pharmacy });
  }
  return [...seen.values()];
}
