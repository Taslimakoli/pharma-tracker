import { StandardMerkleTree } from "@openzeppelin/merkle-tree";
import { bytesToHex, hexToBytes, isHex, keccak256, type Hex } from "viem";

/**
 * Pack-code scheme shared by the admin (listing), the verify page and the backend.
 *
 *   secret   = 16 random bytes, shown as 32 hex characters (XXXX-XXXX-...)
 *   codeHash = keccak256(secret bytes)
 *   leaf     = keccak256(bytes.concat(keccak256(abi.encode(uint32 serial, bytes32 codeHash))))
 *
 * The leaf formula is what OpenZeppelin's StandardMerkleTree builds for
 * ["uint32", "bytes32"], and what PharmaTracker.verifyPack recomputes on-chain.
 */
export const LEAF_ENCODING: string[] = ["uint32", "bytes32"];
export const SECRET_BYTES = 16;
export const SECRET_HEX_LENGTH = SECRET_BYTES * 2;

export type PackLeaf = [number, Hex];

export interface PackCode {
  serial: number;
  /** 32 uppercase hex characters, no dashes. Lives only in browser memory and on labels. */
  secret: string;
  codeHash: Hex;
}

export interface PackProof {
  serial: number;
  codeHash: Hex;
  proof: Hex[];
}

export class InvalidSecretError extends Error {
  constructor() {
    super(
      `The secret code must be ${SECRET_HEX_LENGTH} characters using only 0-9 and A-F (dashes and spaces are ignored).`,
    );
    this.name = "InvalidSecretError";
  }
}

/** Strips dashes and whitespace; returns 32 uppercase hex chars or null. */
export function normalizeSecret(input: string): string | null {
  const clean = input.replace(/[\s-]/g, "").toUpperCase();
  return new RegExp(`^[0-9A-F]{${SECRET_HEX_LENGTH}}$`).test(clean) ? clean : null;
}

/**
 * The one function both admin and verify use to turn a secret into its codeHash.
 * Throws InvalidSecretError for malformed input.
 */
export function parseSecret(input: string): Hex {
  const clean = normalizeSecret(input);
  if (!clean) throw new InvalidSecretError();
  return keccak256(hexToBytes(`0x${clean.toLowerCase()}`));
}

/** "A1B2C3D4..." -> "A1B2-C3D4-..." */
export function formatSecret(secret: string): string {
  const clean = secret.replace(/[\s-]/g, "").toUpperCase();
  return clean.match(/.{1,4}/g)?.join("-") ?? clean;
}

/** Generates `count` fresh secrets with crypto.getRandomValues (browser or Node 19+). */
export function generatePackCodes(count: number): PackCode[] {
  const seen = new Set<string>();
  const codes: PackCode[] = [];
  for (let serial = 0; serial < count; serial++) {
    let secret: string;
    let codeHash: Hex;
    do {
      const bytes = new Uint8Array(SECRET_BYTES);
      globalThis.crypto.getRandomValues(bytes);
      secret = bytesToHex(bytes).slice(2).toUpperCase();
      codeHash = parseSecret(secret);
    } while (seen.has(codeHash));
    seen.add(codeHash);
    codes.push({ serial, secret, codeHash });
  }
  return codes;
}

export function buildPackTree(entries: ReadonlyArray<{ serial: number; codeHash: Hex }>) {
  const values: PackLeaf[] = entries.map((e) => [e.serial, e.codeHash]);
  return StandardMerkleTree.of<PackLeaf>(values, LEAF_ENCODING);
}

/** Builds the tree and returns the root (for listBatch) and per-pack proofs (for the backend). */
export function buildPackProofs(entries: ReadonlyArray<{ serial: number; codeHash: Hex }>): {
  root: Hex;
  proofs: PackProof[];
} {
  const tree = buildPackTree(entries);
  const proofs = entries.map((e, i) => ({
    serial: e.serial,
    codeHash: e.codeHash,
    proof: tree.getProof(i).map(asHex),
  }));
  return { root: asHex(tree.root), proofs };
}

export function verifyPackProof(root: Hex, serial: number, codeHash: Hex, proof: readonly Hex[]): boolean {
  try {
    return StandardMerkleTree.verify<PackLeaf>(root, LEAF_ENCODING, [serial, codeHash], [...proof]);
  } catch {
    return false;
  }
}

function asHex(value: string): Hex {
  if (!isHex(value)) throw new Error(`Expected hex, got ${value}`);
  return value;
}
