import type { Address } from "viem";

/** Shared by the admin browser (signing) and the API routes (verifying). */
export const ADMIN_AUTH_TTL_MS = 5 * 60 * 1000;

export const ADMIN_AUTH_HEADERS = {
  address: "x-celestra-address",
  issuedAt: "x-celestra-issued-at",
  signature: "x-celestra-signature",
} as const;

export function adminAuthMessage(p: { address: Address; issuedAt: number; chainId: number; contract: Address }): string {
  return [
    "Celestra Pharmaceuticals admin sign-in",
    "",
    "Signing proves you control the admin wallet. It does not send a transaction or cost gas.",
    "",
    `Wallet: ${p.address}`,
    `Contract: ${p.contract}`,
    `Chain ID: ${p.chainId}`,
    `Issued at: ${new Date(p.issuedAt).toISOString()}`,
    "Valid for: 5 minutes",
  ].join("\n");
}
