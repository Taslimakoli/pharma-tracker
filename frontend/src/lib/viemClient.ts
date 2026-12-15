import { createPublicClient, http } from "viem";
import { appConfig } from "./config";

/** Read-only client for custom fetchers (paging, event scans, verify). Needs no wallet. */
export const publicClient = createPublicClient({
  chain: appConfig.chain,
  transport: http(appConfig.rpcUrl, { batch: true }),
});
