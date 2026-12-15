import "server-only";
import { getAddress, isAddress, isHex } from "viem";
import type { NextRequest } from "next/server";
import { pharmaTrackerAbi } from "@/generated";
import { ADMIN_AUTH_HEADERS, ADMIN_AUTH_TTL_MS, adminAuthMessage } from "../adminAuth";
import { appConfig } from "../config";
import { contractAddress, serverClient } from "./chain";

export type AdminAuthResult = { ok: true } | { ok: false; status: number; error: string };

/**
 * Verifies the admin session signature sent in headers:
 * - issued within the last 5 minutes,
 * - signed by the claimed wallet (EOA or EIP-1271 smart account),
 * - that wallet equals admin() on-chain right now.
 */
export async function verifyAdminRequest(req: NextRequest): Promise<AdminAuthResult> {
  const rawAddress = req.headers.get(ADMIN_AUTH_HEADERS.address) ?? "";
  const rawIssuedAt = req.headers.get(ADMIN_AUTH_HEADERS.issuedAt) ?? "";
  const signature = req.headers.get(ADMIN_AUTH_HEADERS.signature) ?? "";

  if (!isAddress(rawAddress) || !isHex(signature) || !/^\d{1,16}$/.test(rawIssuedAt)) {
    return { ok: false, status: 401, error: "Admin signature required." };
  }
  const issuedAt = Number(rawIssuedAt);
  const age = Date.now() - issuedAt;
  if (age > ADMIN_AUTH_TTL_MS || age < -30_000) {
    return { ok: false, status: 401, error: "Admin signature expired. Please sign again." };
  }

  const address = getAddress(rawAddress);
  const contract = contractAddress();
  const message = adminAuthMessage({ address, issuedAt, chainId: appConfig.chain.id, contract });

  let valid = false;
  try {
    valid = await serverClient.verifyMessage({ address, message, signature });
  } catch {
    valid = false;
  }
  if (!valid) return { ok: false, status: 401, error: "Invalid admin signature." };

  const admin = await serverClient.readContract({ address: contract, abi: pharmaTrackerAbi, functionName: "admin" });
  if (getAddress(admin) !== address) {
    return { ok: false, status: 403, error: "This wallet is not the current admin." };
  }
  return { ok: true };
}
