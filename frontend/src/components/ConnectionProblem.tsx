"use client";

import { appConfig } from "@/lib/config";
import { describeConnectionError } from "@/lib/errors";
import { Button, Card } from "./ui";

/** Shown when the contract cannot be read: says what is wrong and how to fix it. */
export function ConnectionProblem({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  const info = describeConnectionError(error, {
    rpcUrl: appConfig.rpcUrl,
    contract: appConfig.contractAddress ?? "(not set)",
    chainName: appConfig.chain.name,
  });
  return (
    <Card className="mx-auto max-w-2xl border-amber-200 p-6 sm:p-8">
      <p className="text-xs font-semibold tracking-[0.14em] text-warn uppercase">Blockchain not connected</p>
      <h1 className="mt-2 text-xl font-bold tracking-tight text-ink">{info.title}</h1>
      <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-muted">
        {info.steps.map((s) => (
          <li key={s}>{s}</li>
        ))}
      </ol>
      <Button className="mt-6" onClick={onRetry} loading={retrying}>
        Try again
      </Button>
    </Card>
  );
}
