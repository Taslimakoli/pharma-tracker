import type { NextRequest } from "next/server";
import { Prisma } from "@prisma/client";
import { pharmaTrackerAbi } from "@/generated";
import { uploadBatchSchema } from "@/lib/apiSchemas";
import { getProduct } from "@/lib/catalog";
import { buildPackTree, verifyPackProof } from "@/lib/codes";
import { verifyAdminRequest } from "@/lib/server/adminAuth";
import { contractAddress, serverClient } from "@/lib/server/chain";
import { prisma } from "@/lib/server/db";
import { json, jsonError, zodMessage } from "@/lib/server/http";
import { hashPackImage } from "@/lib/server/packImage";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Admin uploads codeHash + proof for every pack of a freshly listed batch.
 * Nothing is trusted: the Merkle root, image hash and pack count are all
 * re-checked against the contract before anything is stored.
 */
export async function POST(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) return jsonError(auth.status, auth.error);

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return jsonError(400, "Request body must be JSON.");
  }
  const parsed = uploadBatchSchema.safeParse(body);
  if (!parsed.success) return jsonError(400, zodMessage(parsed.error));
  const { batchCode, productSlug } = parsed.data;
  const packs = parsed.data.packs.map((p) => ({
    serial: p.serial,
    codeHash: p.codeHash.toLowerCase() as `0x${string}`,
    proof: p.proof.map((h) => h.toLowerCase() as `0x${string}`),
  }));

  if (!getProduct(productSlug)) return jsonError(400, `Unknown product "${productSlug}".`);

  const onchain = await serverClient.readContract({
    address: contractAddress(),
    abi: pharmaTrackerAbi,
    functionName: "getBatch",
    args: [BigInt(batchCode)],
  });
  if (onchain.manufactureDate === 0) return jsonError(404, `Batch ${batchCode} does not exist on-chain.`);

  if (packs.length !== onchain.packCount) {
    return jsonError(400, `Expected ${onchain.packCount} packs, received ${packs.length}.`);
  }
  const serials = new Set(packs.map((p) => p.serial));
  const serialsOk = serials.size === packs.length && packs.every((p) => p.serial < onchain.packCount);
  if (!serialsOk) return jsonError(400, `Serials must be exactly 0 to ${onchain.packCount - 1}, each once.`);
  if (new Set(packs.map((p) => p.codeHash)).size !== packs.length) {
    return jsonError(400, "Duplicate code hashes in upload.");
  }

  const root = buildPackTree(packs).root.toLowerCase();
  if (root !== onchain.merkleRoot.toLowerCase()) {
    return jsonError(400, "Uploaded codes do not match the batch's on-chain Merkle root.");
  }
  const badProof = packs.find((p) => !verifyPackProof(onchain.merkleRoot, p.serial, p.codeHash, p.proof));
  if (badProof) return jsonError(400, `Proof for serial ${badProof.serial} does not verify.`);

  let imageHash: string;
  try {
    imageHash = await hashPackImage(productSlug);
  } catch {
    return jsonError(400, `No product image found for "${productSlug}".`);
  }
  if (imageHash.toLowerCase() !== onchain.imageHash.toLowerCase()) {
    return jsonError(400, "The product image does not match the batch's on-chain image hash.");
  }

  try {
    await prisma.$transaction([
      prisma.batch.create({ data: { batchCode, productSlug } }),
      prisma.pack.createMany({
        data: packs.map((p) => ({ batchCode, serial: p.serial, codeHash: p.codeHash, proof: p.proof })),
      }),
    ]);
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      return jsonError(409, `Batch ${batchCode} (or one of its codes) is already registered.`);
    }
    throw err;
  }

  return json({ ok: true, batchCode, packs: packs.length }, 201);
}
