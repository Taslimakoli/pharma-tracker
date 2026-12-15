import type { NextRequest } from "next/server";
import type { AdminStats } from "@/lib/apiSchemas";
import { verifyAdminRequest } from "@/lib/server/adminAuth";
import { prisma } from "@/lib/server/db";
import { json, jsonError } from "@/lib/server/http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** Verification-scan statistics for the admin dashboard (admin-signed). */
export async function GET(req: NextRequest) {
  const auth = await verifyAdminRequest(req);
  if (!auth.ok) return jsonError(auth.status, auth.error);

  const [sum, packsScanned, packsRegistered, batches] = await Promise.all([
    prisma.pack.aggregate({ _sum: { scanCount: true } }),
    prisma.pack.count({ where: { scanCount: { gt: 0 } } }),
    prisma.pack.count(),
    prisma.batch.findMany({ select: { batchCode: true }, orderBy: { batchCode: "asc" } }),
  ]);

  const stats: AdminStats = {
    totalScans: sum._sum.scanCount ?? 0,
    packsScanned,
    packsRegistered,
    registeredBatchCodes: batches.map((b) => b.batchCode),
  };
  return json(stats);
}
