import "server-only";
import { createPublicClient, http, type Address } from "viem";
import { appConfig, requireContractAddress } from "../config";

/** Server-side read client. RPC_URL (private) wins over the public RPC. */
export const serverClient = createPublicClient({
  chain: appConfig.chain,
  transport: http(process.env.RPC_URL || appConfig.rpcUrl),
});

export function contractAddress(): Address {
  return requireContractAddress();
}
