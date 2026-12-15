import { defineConfig } from "@wagmi/cli";
import { hardhat, react } from "@wagmi/cli/plugins";

/**
 * Generates src/generated.ts (typed ABI + React hooks) from the compiled
 * PharmaTracker contract in ../blockchain. Run: npm run generate:abi
 * The contract address is NOT baked in: it comes from src/lib/config.ts.
 */
export default defineConfig({
  out: "src/generated.ts",
  plugins: [
    hardhat({
      project: "../blockchain",
      include: ["PharmaTracker.json"],
      commands: { clean: false, build: "npx hardhat compile", rebuild: false },
    }),
    react(),
  ],
});
