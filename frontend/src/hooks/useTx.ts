"use client";

import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import type { Address, Hash, TransactionReceipt } from "viem";
import { useAccount, useSwitchChain } from "wagmi";
import { waitForTransactionReceipt } from "wagmi/actions";
import { appConfig } from "@/lib/config";
import { friendlyError } from "@/lib/errors";
import { wagmiConfig } from "@/lib/wagmi";

export type TxPhase = "idle" | "switching" | "simulating" | "signing" | "confirming" | "success" | "error";

export interface TxState {
  phase: TxPhase;
  hash?: Hash;
  error?: string;
}

export interface TxContext {
  account: Address;
  /** Call after simulateContract succeeds, right before writeContract. */
  markSigning: () => void;
}

/**
 * Runs one contract write: switch chain if needed -> simulate -> sign -> wait for receipt.
 * The `send` callback does simulateContract + writeContract with concrete ABI types.
 */
export function useTx() {
  const { address, chainId } = useAccount();
  const { switchChainAsync } = useSwitchChain();
  const queryClient = useQueryClient();
  const [state, setState] = useState<TxState>({ phase: "idle" });

  const run = useCallback(
    async (send: (ctx: TxContext) => Promise<Hash>): Promise<TransactionReceipt | null> => {
      if (!address) {
        setState({ phase: "error", error: "Connect your wallet first." });
        return null;
      }
      try {
        if (chainId !== appConfig.chain.id) {
          setState({ phase: "switching" });
          await switchChainAsync({ chainId: appConfig.chain.id });
        }
        setState({ phase: "simulating" });
        const hash = await send({ account: address, markSigning: () => setState({ phase: "signing" }) });
        setState({ phase: "confirming", hash });
        const receipt = await waitForTransactionReceipt(wagmiConfig, { hash });
        if (receipt.status !== "success") throw new Error("The transaction was reverted.");
        setState({ phase: "success", hash });
        await queryClient.invalidateQueries();
        return receipt;
      } catch (err) {
        setState((s) => ({ phase: "error", hash: s.hash, error: friendlyError(err) }));
        return null;
      }
    },
    [address, chainId, switchChainAsync, queryClient],
  );

  const reset = useCallback(() => setState({ phase: "idle" }), []);
  const busy = state.phase === "switching" || state.phase === "simulating" || state.phase === "signing" || state.phase === "confirming";

  return { state, run, reset, busy };
}
