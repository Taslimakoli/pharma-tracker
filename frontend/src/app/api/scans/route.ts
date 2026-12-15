import type { NextRequest } from "next/server";
import { pharmaTrackerAbi } from "@/generated";
import { proofSchema, scanRequestSchema, type ScanResult } from "@/lib/apiSchemas";
import { contractAddress, serverClient } from "@/lib/server/chain";
import { prisma } from "@/lib/server/db";
import { json, jsonError, zodMessage } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Records a verification scan. The server never trusts the browser's result:
 * it re-runs verifyPack on-chain and counts the scan only when the code is valid.
 */
export async function POST(req: NextRequest) {
  const limited = rateLimit(req, "scans", 20);
  if (limited) return limited;

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Request body must be JSON.");
  }
  const parsed = scanRequestSchema.safeParse(body);
  if (!parsed.success) return jsonError(400, zodMessage(parsed.error));
  const { batchCode, serial } = parsed.data;
  const codeHash = parsed.data.codeHash.toLowerCase() as `0x${string}`;

  const pack = await prisma.pack.findUnique({ where: { codeHash } });
  if (!pack || pack.batchCode !== batchCode || pack.serial !== serial) {
    return jsonError(404, "This code is not registered.");
  }

  const [isRegistered, isCodeValid] = await serverClient.readContract({
    address: contractAddress(),
    abi: pharmaTrackerAbi,
    functionName: "verifyPack",
    args: [BigInt(batchCode), serial, codeHash, proofSchema.parse(pack.proof) as `0x${string}`[]],
  });
  if (!isRegistered || !isCodeValid) return jsonError(422, "The code did not verify on-chain.");

  // One SQLite transaction: increment, then stamp the first-verified time if unset.
  const updated = await prisma.$transaction(async (tx) => {
    const p = await tx.pack.update({ where: { codeHash }, data: { scanCount: { increment: 1 } } });
    if (p.firstVerifiedAt) return p;
    return tx.pack.update({ where: { codeHash }, data: { firstVerifiedAt: new Date() } });
  });

  const result: ScanResult = {
    isFirst: updated.scanCount === 1,
    count: updated.scanCount,
    firstVerifiedAt: updated.firstVerifiedAt?.toISOString() ?? null,
  };
  return json(result);
}
