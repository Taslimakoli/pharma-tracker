"use client";

import { useMutation } from "@tanstack/react-query";
import { useMemo } from "react";
import { useAllBatches } from "@/hooks/useAllBatches";
import { useChainNow } from "@/hooks/useChainNow";
import { adminStatsSchema, apiErrorSchema } from "@/lib/apiSchemas";
import { batchStatus } from "@/lib/batches";
import { PRODUCTS, getProductByName } from "@/lib/catalog";
import { PACKS_PER_BATCH } from "@/lib/config";
import { friendlyError } from "@/lib/errors";
import { formatChainDate } from "@/lib/format";
import { formatBatchCode } from "@/lib/packId";
import { Alert, Button, Card, EmptyState, Loading, SectionTitle, StatCard } from "../ui";
import type { AdminTab } from "./AdminApp";
import { useAdminSession } from "./AdminSession";
import { PendingReturnsList, usePendingReturns } from "./Returns";
import { BatchLabel, BatchStatusBadge } from "./shared";

const TARGET_PACKS = PRODUCTS.length * PACKS_PER_BATCH;

export function Dashboard({ onNavigate }: { onNavigate: (tab: AdminTab) => void }) {
  const batches = useAllBatches();
  const now = useChainNow();
  const pendingReturns = usePendingReturns();
  const pendingCount = pendingReturns.data?.length ?? 0;
  const { adminFetch } = useAdminSession();

  const stats = useMutation({
    mutationFn: async () => {
      const res = await adminFetch("/api/admin/stats");
      const body: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        const err = apiErrorSchema.safeParse(body);
        throw new Error(err.success ? err.data.error : `Request failed (${res.status}).`);
      }
      return adminStatsSchema.parse(body);
    },
  });

  const summary = useMemo(() => {
    const list = batches.data ?? [];
    const counts = { active: 0, recalled: 0, expired: 0 };
    let packs = 0;
    let unassigned = 0;
    const products = new Set<string>();
    for (const b of list) {
      counts[batchStatus(b, now)] += 1;
      packs += b.packCount;
      unassigned += b.unassignedPacks;
      if (getProductByName(b.name)) products.add(b.name);
    }
    return { total: list.length, ...counts, packs, unassigned, products: products.size };
  }, [batches.data, now]);

  if (batches.isLoading) return <Loading label="Reading batches from the blockchain…" />;
  if (batches.isError) return <Alert tone="bad" title="Could not read batches">{friendlyError(batches.error)}</Alert>;

  const missingUploads =
    stats.data && batches.data
      ? batches.data.filter((b) => !stats.data.registeredBatchCodes.includes(Number(b.batchCode)))
      : [];
  const pct = Math.min(100, Math.round((summary.packs / TARGET_PACKS) * 100));
  const recent = [...(batches.data ?? [])].reverse().slice(0, 5);

  return (
    <div className="space-y-10">
      <section aria-label="Quick actions" className="grid gap-4 sm:grid-cols-3">
        <QuickAction
          title="List a new batch"
          body="Pick a medicine, generate 50 secret pack codes and print the labels."
          action="List batch"
          onClick={() => onNavigate("list")}
        />
        <QuickAction
          title="Expired stock returns"
          body={
            pendingCount > 0
              ? `${pendingCount} request${pendingCount === 1 ? "" : "s"} waiting for you to confirm or reject.`
              : "No return requests waiting right now."
          }
          action="Review returns"
          highlight={pendingCount > 0}
          onClick={() => onNavigate("returns")}
        />
        <QuickAction
          title="Inventory & recalls"
          body="See every batch, its status and unassigned packs, and recall a batch."
          action="Open inventory"
          onClick={() => onNavigate("inventory")}
        />
      </section>

      <section>
        <SectionTitle title="Returns waiting for a decision">
          Expired packs pharmacies want to send back. Confirm or reject them here.
        </SectionTitle>
        <PendingReturnsList />
      </section>

      <section>
        <SectionTitle title="On-chain overview">Read live from the PharmaTracker contract.</SectionTitle>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <StatCard label="Total batches" value={summary.total} hint="batchCount()" />
          <StatCard label="Active" value={summary.active} />
          <StatCard label="Recalled" value={summary.recalled} />
          <StatCard label="Expired" value={summary.expired} />
        </div>
        <Card className="mt-4 p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <p className="text-sm font-semibold text-ink">Packs listed</p>
            <p className="text-sm text-muted tabular-nums">
              <strong className="text-ink">{summary.packs}</strong> / {TARGET_PACKS} target ({PRODUCTS.length} products ×{" "}
              {PACKS_PER_BATCH})
            </p>
          </div>
          <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-canvas" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
            <div className="h-full rounded-full bg-brand-600" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 text-xs text-muted">
            {summary.products} of {PRODUCTS.length} products have at least one batch · {summary.unassigned} packs not yet
            assigned to a pharmacy
          </p>
        </Card>
      </section>

      <section>
        <SectionTitle title="Verification scans">From the verification server. Requires a one-time admin signature.</SectionTitle>
        {!stats.data ? (
          <Card className="flex flex-col items-start gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted">Sign a message (no gas) to load scan statistics.</p>
            <Button onClick={() => stats.mutate()} loading={stats.isPending}>
              Load scan statistics
            </Button>
          </Card>
        ) : (
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
            <StatCard label="Total scans" value={stats.data.totalScans} hint="Valid on-chain checks" />
            <StatCard label="Packs scanned" value={stats.data.packsScanned} hint="Distinct packs checked at least once" />
            <StatCard label="Packs registered" value={stats.data.packsRegistered} hint="Proofs stored on the server" />
          </div>
        )}
        {stats.isError && <Alert tone="bad" className="mt-3">{friendlyError(stats.error)}</Alert>}
        {missingUploads.length > 0 && (
          <Alert tone="warn" className="mt-4" title="Batches without uploaded proofs">
            Customers cannot verify packs from {missingUploads.map((b) => formatBatchCode(b.batchCode)).join(", ")}{" "}
            because their proofs never reached the server. If the secrets were lost, delist these batches.
          </Alert>
        )}
      </section>

      <section>
        <SectionTitle title="Latest batches" />
        {recent.length === 0 ? (
          <EmptyState title="No batches yet">List your first batch from the “List batch” tab.</EmptyState>
        ) : (
          <Card className="divide-y divide-line">
            {recent.map((b) => (
              <div key={b.batchCode.toString()} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <BatchLabel batch={b} />
                <div className="flex items-center gap-3 text-sm text-muted">
                  <span className="hidden sm:inline">EXP {formatChainDate(b.expiryDate)}</span>
                  <BatchStatusBadge batch={b} />
                </div>
              </div>
            ))}
          </Card>
        )}
      </section>
    </div>
  );
}

function QuickAction({
  title,
  body,
  action,
  onClick,
  highlight = false,
}: {
  title: string;
  body: string;
  action: string;
  onClick: () => void;
  highlight?: boolean;
}) {
  return (
    <Card className={highlight ? "flex flex-col border-amber-300 bg-warn-bg p-5" : "flex flex-col p-5"}>
      <h2 className="font-bold text-ink">{title}</h2>
      <p className="mt-1 flex-1 text-sm text-muted">{body}</p>
      <Button className="mt-4 self-start" size="sm" variant={highlight ? "primary" : "secondary"} onClick={onClick}>
        {action}
      </Button>
    </Card>
  );
}
