import type { Hex } from "viem";
import { pharmaTrackerAbi } from "@/generated";
import { apiErrorSchema, packLookupSchema, scanResultSchema, type PackLookup, type ScanResult } from "./apiSchemas";
import type { Batch } from "./batches";
import { getProduct, getProductByName, type Product } from "./catalog";
import { requireContractAddress } from "./config";
import { hashImageUrl } from "./imageHash";
import { publicClient } from "./viemClient";

export type VerifyKind = "invalid" | "recalled" | "expired" | "authentic" | "repeat";

export type VerifyOutcome =
  | { kind: "invalid" }
  | {
      kind: Exclude<VerifyKind, "invalid">;
      batchCode: bigint;
      serial: number;
      batch: Batch;
      product: Product | null;
      /** null when no catalog product could be matched. */
      imageVerified: boolean | null;
      /** null when the scan could not be recorded (the on-chain result still stands). */
      scan: ScanResult | null;
    };

export interface VerifyInput {
  /** keccak256 of the secret code, computed in the browser by parseSecret. */
  codeHash: Hex;
}

async function fetchLookup(url: string): Promise<PackLookup | null> {
  const res = await fetch(url, { cache: "no-store" });
  if (res.status === 404) return null;
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const err = apiErrorSchema.safeParse(body);
    throw new Error(err.success ? err.data.error : `Lookup failed (${res.status}).`);
  }
  return packLookupSchema.parse(body);
}

async function recordScan(batchCode: bigint, serial: number, codeHash: Hex): Promise<ScanResult | null> {
  try {
    const res = await fetch("/api/scans", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ batchCode: Number(batchCode), serial, codeHash }),
    });
    if (!res.ok) return null;
    return scanResultSchema.parse(await res.json());
  } catch {
    return null;
  }
}

/**
 * Full customer verification:
 * backend proof lookup by code hash -> verifyPack on-chain (public client, no wallet) -> record scan -> image check.
 */
export async function verifyPackCode(input: VerifyInput): Promise<VerifyOutcome> {
  const contract = requireContractAddress();

  const lookup = await fetchLookup(`/api/lookup/${input.codeHash}`);
  if (!lookup) return { kind: "invalid" };

  const batchCode = BigInt(lookup.batchCode);
  const serial = lookup.serial;
  const proof = lookup.proof as Hex[];

  const [[isRegistered, isCodeValid, isActive, isNotExpired], batch] = await Promise.all([
    publicClient.readContract({
      address: contract,
      abi: pharmaTrackerAbi,
      functionName: "verifyPack",
      args: [batchCode, serial, input.codeHash, proof],
    }),
    publicClient.readContract({ address: contract, abi: pharmaTrackerAbi, functionName: "getBatch", args: [batchCode] }),
  ]);
  if (!isRegistered || !isCodeValid) return { kind: "invalid" };

  const [scan, product] = await Promise.all([
    recordScan(batchCode, serial, input.codeHash),
    Promise.resolve(getProduct(lookup.productSlug) ?? getProductByName(batch.name) ?? null),
  ]);

  let imageVerified: boolean | null = null;
  if (product) {
    try {
      imageVerified = (await hashImageUrl(product.image)).toLowerCase() === batch.imageHash.toLowerCase();
    } catch {
      imageVerified = false;
    }
  }

  const kind: Exclude<VerifyKind, "invalid"> = !isActive
    ? "recalled"
    : !isNotExpired
      ? "expired"
      : scan && !scan.isFirst
        ? "repeat"
        : "authentic";

  return { kind, batchCode, serial, batch, product, imageVerified, scan };
}
