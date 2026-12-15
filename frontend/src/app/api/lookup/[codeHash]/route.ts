import type { NextRequest } from "next/server";
import { hex32, proofSchema } from "@/lib/apiSchemas";
import { prisma } from "@/lib/server/db";
import { json, jsonError } from "@/lib/server/http";
import { rateLimit } from "@/lib/server/rateLimit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Mode A: secret only. Finds the pack by keccak256(secret). */
export async function GET(req: NextRequest, ctx: { params: Promise<{ codeHash: string }> }) {
  const limited = rateLimit(req, "lookup", 30);
  if (limited) return limited;

  const { codeHash } = await ctx.params;
  const parsed = hex32.safeParse(codeHash);
  if (!parsed.success) return jsonError(400, "Invalid code hash.");

  const pack = await prisma.pack.findUnique({
    where: { codeHash: parsed.data.toLowerCase() },
    include: { batch: true },
  });
  if (!pack) return jsonError(404, "Code not found.");

  return json({
    batchCode: pack.batchCode,
    serial: pack.serial,
    productSlug: pack.batch.productSlug,
    proof: proofSchema.parse(pack.proof),
  });
}
