"use client";

import type { TxState } from "@/hooks/useTx";
import { Alert, Spinner } from "./ui";

const LABELS: Partial<Record<TxState["phase"], string>> = {
  switching: "Switching your wallet to the right network…",
  simulating: "Checking the transaction…",
  signing: "Confirm the transaction in your wallet…",
  confirming: "Waiting for the transaction to be confirmed…",
};

export function TxStatus({ state, successText = "Transaction confirmed." }: { state: TxState; successText?: string }) {
  const label = LABELS[state.phase];
  if (label) {
    return (
      <div role="status" className="mt-3 flex items-start gap-2 text-sm text-muted">
        <Spinner className="mt-0.5 size-4 shrink-0 text-brand-700" />
        <span>
          {label}
          {state.hash && <span className="mt-0.5 block font-mono text-xs break-all text-subtle">{state.hash}</span>}
        </span>
      </div>
    );
  }
  if (state.phase === "success") {
    return (
      <Alert tone="ok" className="mt-3">
        {successText}
      </Alert>
    );
  }
  if (state.phase === "error") {
    return (
      <Alert tone="bad" className="mt-3">
        {state.error}
      </Alert>
    );
  }
  return null;
}
