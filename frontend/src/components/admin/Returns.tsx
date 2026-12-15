"use client";

import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import type { Address } from "viem";
import { simulateContract, writeContract } from "wagmi/actions";
import { pharmaTrackerAbi } from "@/generated";
import { useAllBatches } from "@/hooks/useAllBatches";
import { useTx } from "@/hooks/useTx";
import { ReturnStatus } from "@/lib/batches";
import { appConfig, requireContractAddress } from "@/lib/config";
import { friendlyError } from "@/lib/errors";
import { fetchReturnRequestPairs } from "@/lib/events";
import { formatChainDate } from "@/lib/format";
import { formatBatchCode } from "@/lib/packId";
import { publicClient } from "@/lib/viemClient";
import { wagmiConfig } from "@/lib/wagmi";
import { TxStatus } from "../TxStatus";
import { Alert, Button, Card, EmptyState, Loading, SectionTitle } from "../ui";
import { BatchLabel } from "./shared";

async function fetchPendingReturns(contract: Address) {
  const pairs = await fetchReturnRequestPairs(contract);
  const withStock = await Promise.all(
    pairs.map(async (p) => ({
      ...p,
      stock: await publicClient.readContract({
        address: contract,
        abi: pharmaTrackerAbi,
        functionName: "getPharmacyStock",
        args: [p.batchCode, p.pharmacy],
      }),
    })),
  );
  return withStock.filter((r) => r.stock.status === ReturnStatus.Requested);
}

/** Return requests still waiting for the company's decision (shared by Dashboard and Returns). */
export function usePendingReturns() {
  const contract = appConfig.contractAddress;
  return useQuery({
    queryKey: ["pendingReturns", contract],
    queryFn: () => (contract ? fetchPendingReturns(contract) : Promise.resolve([])),
    enabled: !!contract,
  });
}

/** Pending expired-stock returns with Confirm / Reject actions. */
export function PendingReturnsList() {
  const batches = useAllBatches();
  const pending = usePendingReturns();
  const tx = useTx();
  const [acting, setActing] = useState<string | null>(null);
  const [lastAction, setLastAction] = useState<string>("Done.");

  async function decide(batchCode: bigint, pharmacy: Address, accept: boolean) {
    setActing(`${batchCode}-${pharmacy}-${accept}`);
    setLastAction(
      accept
        ? `Return for batch ${formatBatchCode(batchCode)} confirmed. The packs were removed from the pharmacy's stock.`
        : `Return for batch ${formatBatchCode(batchCode)} rejected. The pharmacy keeps its packs and may request again.`,
    );
    const address = requireContractAddress();
    await tx.run(async ({ account, markSigning }) => {
      if (accept) {
        const { request } = await simulateContract(wagmiConfig, {
          address,
          abi: pharmaTrackerAbi,
          functionName: "confirmReturn",
          args: [batchCode, pharmacy],
          account,
        });
        markSigning();
        return writeContract(wagmiConfig, request);
      }
      const { request } = await simulateContract(wagmiConfig, {
        address,
        abi: pharmaTrackerAbi,
        functionName: "rejectReturn",
        args: [batchCode, pharmacy],
        account,
      });
      markSigning();
      return writeContract(wagmiConfig, request);
    });
    setActing(null);
  }

  if (pending.isLoading || batches.isLoading) return <Loading label="Reading return requests…" />;
  if (pending.isError) return <Alert tone="bad">{friendlyError(pending.error)}</Alert>;

  const byCode = new Map((batches.data ?? []).map((b) => [b.batchCode, b]));
  const rows = pending.data ?? [];

  return (
    <div>
      <TxStatus state={tx.state} successText={lastAction} />
      {rows.length === 0 ? (
        <div className="mt-3">
          <EmptyState title="No return requests waiting">
            When a pharmacy asks to send back packs of an expired batch, the request appears here to confirm or reject.
          </EmptyState>
        </div>
      ) : (
        <Card className="mt-3 divide-y divide-line">
          {rows.map((r) => {
            const batch = byCode.get(r.batchCode);
            const key = `${r.batchCode}-${r.pharmacy}`;
            return (
              <div key={key} className="grid gap-3 p-4 md:grid-cols-[minmax(0,1.6fr)_minmax(0,1.4fr)_auto] md:items-center">
                {batch ? <BatchLabel batch={batch} /> : <p className="font-mono text-sm">Batch {r.batchCode.toString()}</p>}
                <div className="text-sm">
                  <p className="text-xs text-subtle">Pharmacy</p>
                  <p className="font-mono text-xs break-all text-muted">{r.pharmacy}</p>
                  <p className="mt-1 text-ink">
                    Returning <strong>{r.stock.returnQuantity}</strong> of {r.stock.assigned} packs held
                    {batch && <span className="text-subtle"> · expired {formatChainDate(batch.expiryDate)}</span>}
                  </p>
                </div>
                <div className="flex gap-2 md:justify-end">
                  <Button
                    size="sm"
                    loading={tx.busy && acting === `${key}-true`}
                    disabled={tx.busy}
                    onClick={() => decide(r.batchCode, r.pharmacy, true)}
                  >
                    Confirm return
                  </Button>
                  <Button
                    size="sm"
                    variant="danger"
                    loading={tx.busy && acting === `${key}-false`}
                    disabled={tx.busy}
                    onClick={() => decide(r.batchCode, r.pharmacy, false)}
                  >
                    Reject
                  </Button>
                </div>
              </div>
            );
          })}
        </Card>
      )}
    </div>
  );
}

export function Returns() {
  return (
    <div>
      <SectionTitle title="Expired stock returns">
        Pharmacies can ask to send back packs once a batch has expired. Confirming removes the packs from their
        holdings; rejecting leaves their stock unchanged so they can request again.
      </SectionTitle>
      <PendingReturnsList />
    </div>
  );
}
