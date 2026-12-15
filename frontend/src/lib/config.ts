import { defineChain, getAddress, isAddress, type Address, type Chain } from "viem";

/**
 * Single source of chain configuration: contract address, chain, RPC and
 * deploy block. Values come from NEXT_PUBLIC_* env vars (see .env.example).
 * NEXT_PUBLIC_* must be referenced literally so Next.js can inline them.
 */
const rawAddress = process.env.NEXT_PUBLIC_CONTRACT_ADDRESS ?? "";
const chainId = Number(process.env.NEXT_PUBLIC_CHAIN_ID ?? "31337");
const rpcUrl = process.env.NEXT_PUBLIC_RPC_URL || "http://127.0.0.1:8545";

const ETH = { name: "Ether", symbol: "ETH", decimals: 18 } as const;

/** Chains are defined here (not imported from viem/chains) to keep the bundle small. */
function resolveChain(id: number, rpc: string): Chain {
  const rpcUrls = { default: { http: [rpc] } };
  if (id === 31337) return defineChain({ id, name: "Hardhat Local", nativeCurrency: ETH, rpcUrls, testnet: true });
  if (id === 11155111) {
    return defineChain({
      id,
      name: "Sepolia",
      nativeCurrency: { ...ETH, name: "Sepolia Ether" },
      rpcUrls,
      blockExplorers: { default: { name: "Etherscan", url: "https://sepolia.etherscan.io" } },
      testnet: true,
    });
  }
  return defineChain({ id, name: `Chain ${id}`, nativeCurrency: ETH, rpcUrls });
}

export const appConfig = {
  /** Null when the env var is missing or not a valid address. */
  contractAddress: isAddress(rawAddress) ? getAddress(rawAddress) : null,
  chain: resolveChain(chainId, rpcUrl),
  rpcUrl,
  deployBlock: BigInt(process.env.NEXT_PUBLIC_DEPLOY_BLOCK || "0"),
  logChunkSize: BigInt(process.env.NEXT_PUBLIC_LOG_CHUNK_SIZE || "50000"),
  siteUrl: (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, ""),
} as const;

export const COMPANY = {
  name: "Celestra Pharmaceuticals Ltd.",
  shortName: "Celestra",
  tagline: "Trusted care, verified on-chain",
  email: "verify@celestra.example",
  phone: "+1 (555) 010-2040",
  address: "Unit 4, Meridian Science Park, Example City",
} as const;

/** Every batch is listed with exactly this many packs. */
export const PACKS_PER_BATCH = 50;
export const DEFAULT_SHELF_LIFE_DAYS = 730;

/** Throws a clear error when the contract address is not configured. */
export function requireContractAddress(): Address {
  if (!appConfig.contractAddress) {
    throw new Error(
      "NEXT_PUBLIC_CONTRACT_ADDRESS is missing or invalid. Set it in frontend/.env and restart the dev server.",
    );
  }
  return appConfig.contractAddress;
}
