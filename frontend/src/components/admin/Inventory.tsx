"use client";

import { useMemo, useState } from "react";
import { simulateContract, writeContract } from "wagmi/actions";
import { pharmaTrackerAbi } from "@/generated";
import { useAllBatches } from "@/hooks/useAllBatches";
import { useChainNow } from "@/hooks/useChainNow";
import { useTx } from "@/hooks/useTx";
import { batchStatus, type BatchStatus } from "@/lib/batches";
import { requireContractAddress } from "@/lib/config";
import { friendlyError } from "@/lib/errors";
import { formatChainDate, formatEth } from "@/lib/format";
import { formatBatchCode } from "@/lib/packId";
import { wagmiConfig } from "@/lib/wagmi";
import { TxStatus } from "../TxStatus";
import { Alert, Button, Card, EmptyState, Loading, SectionTitle, cx } from "../ui";
import { BatchLabel, BatchStatusBadge } from "./shared";

type Filter = "all" | BatchStatus;

export function Inventory() {
  const batches = useAllBatches();
  const tx = useTx();
  const now = useChainNow();
  const [filter, setFilter] = useState<Filter>("all");
  const [confirming, setConfirming] = useState<bigint | null>(null);
  const [acting, setActing] = useState<bigint | null>(null);

  const list = useMemo(() => {
    const all = [...(batches.data ?? [])].reverse();
    return filter === "all" ? all : all.filter((b) => batchStatus(b, now) === filter);
  }, [batches.data, filter, now]);

  async function delist(batchCode: bigint) {
    setConfirming(null);
    setActing(batchCode);
    const contract = requireContractAddress();
    await tx.run(async ({ account, markSigning }) => {
      const { request } = await simulateContract(wagmiConfig, {
        address: contract,
        abi: pharmaTrackerAbi,
        functionName: "deListBatch",
        args: [batchCode],
        account,
      });
      markSigning();
      return writeContract(wagmiConfig, request);
    });
    setActing(null);
  }

  if (batches.isLoading) return <Loading label="Reading batches from the blockchain…" />;
  if (batches.isError) return <Alert tone="bad" title="Could not read batches">{friendlyError(batches.error)}</Alert>;

  return (
    <div>
      <SectionTitle title="Inventory">
        Every batch ever listed. Recalled batches stay visible, marked as Recalled.
      </SectionTitle>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filter batches">
        {(["all", "active", "recalled", "expired"] as const).map((f) => (
          <button
            key={f}
            type="button"
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
            className={cx(
              "h-8 rounded-full border px-3 text-sm font-semibold capitalize",
              filter === f ? "border-brand-700 bg-brand-700 text-white" : "border-line bg-white text-muted hover:text-ink",
            )}
          >
            {f}
          </button>
        ))}
      </div>

      <TxStatus state={tx.state} successText="Batch recalled." />

      {list.length === 0 ? (
        <div className="mt-4">
          <EmptyState title={filter === "all" ? "No batches yet" : `No ${filter} batches`} />
        </div>
      ) : (
        <Card className="mt-4 divide-y divide-line">
          {list.map((b) => {
            const status = batchStatus(b, now);
            const key = b.batchCode;
            return (
              <div key={key.toString()} className="grid gap-3 p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,1.4fr)_auto] md:items-center">
                <BatchLabel batch={b} />
                <dl className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <dt className="text-subtle">MFG / EXP</dt>
                    <dd className="font-semibold text-ink">
                      {formatChainDate(b.manufactureDate)}
                      <br />
                      {formatChainDate(b.expiryDate)}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-subtle">Unassigned</dt>
                    <dd className="font-semibold text-ink tabular-nums">
                      {b.unassignedPacks} / {b.packCount}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-subtle">Price</dt>
                    <dd className="font-semibold text-ink">{formatEth(b.price)}</dd>
                  </div>
                </dl>
                <div className="flex items-center gap-2 md:justify-end">
                  <BatchStatusBadge batch={b} />
                  {status !== "recalled" &&
                    (confirming === key ? (
                      <span className="flex items-center gap-2">
                        <Button size="sm" variant="danger" onClick={() => delist(key)}>
                          Confirm recall
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setConfirming(null)}>
                          Cancel
                        </Button>
                      </span>
                    ) : (
                      <Button
                        size="sm"
                        variant="secondary"
                        loading={acting === key && tx.busy}
                        disabled={tx.busy}
                        onClick={() => setConfirming(key)}
                        aria-label={`Delist batch ${formatBatchCode(key)}`}
                      >
                        Delist
                      </Button>
                    ))}
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}
