import { keccak256, type Hex } from "viem";

/** keccak256 of the exact bytes of a product image served from /public. */
export async function hashImageUrl(url: string): Promise<Hex> {
  const res = await fetch(url, { cache: "no-store" });
  if (!res.ok) throw new Error(`Could not load product image (${res.status}).`);
  const bytes = new Uint8Array(await res.arrayBuffer());
  return keccak256(bytes);
}
