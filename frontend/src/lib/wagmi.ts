import { createConfig, http, injected } from "wagmi";
import { appConfig } from "./config";

export const wagmiConfig = createConfig({
  chains: [appConfig.chain],
  connectors: [injected()],
  transports: { [appConfig.chain.id]: http(appConfig.rpcUrl, { batch: true }) },
  ssr: true,
});

declare module "wagmi" {
  interface Register {
    config: typeof wagmiConfig;
  }
}
