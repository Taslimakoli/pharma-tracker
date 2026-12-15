import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { keccak256, type Hex } from "viem";

/** keccak256 of the product image bytes on disk (same bytes the browser hashes). */
export async function hashPackImage(slug: string): Promise<Hex> {
  const file = path.join(process.cwd(), "public", "packs", `${slug}.svg`);
  return keccak256(new Uint8Array(await readFile(file)));
}
