"use client";

import { useChainNow } from "@/hooks/useChainNow";
import { batchStatus, type Batch, type BatchStatus } from "@/lib/batches";
import { getProductByName } from "@/lib/catalog";
import { formatBatchCode } from "@/lib/packId";
import { Badge } from "../ui";

const STATUS: Record<BatchStatus, { tone: "ok" | "bad" | "warn"; label: string }> = {
  active: { tone: "ok", label: "Active" },
  recalled: { tone: "bad", label: "Recalled" },
  expired: { tone: "warn", label: "Expired" },
};

export function BatchStatusBadge({ batch }: { batch: Pick<Batch, "isActive" | "expiryDate"> }) {
  const now = useChainNow();
  const s = STATUS[batchStatus(batch, now)];
  return <Badge tone={s.tone}>{s.label}</Badge>;
}

/** Small product thumbnail + name for a batch row. */
export function BatchLabel({ batch }: { batch: Pick<Batch, "name" | "batchCode"> }) {
  const product = getProductByName(batch.name);
  return (
    <div className="flex min-w-0 items-center gap-3">
      <div className="w-16 shrink-0 rounded-lg bg-canvas p-1">
        {product ? (
          // eslint-disable-next-line @next/next/no-img-element -- static SVG
          <img src={product.image} alt="" width={500} height={345} className="h-auto w-full" />
        ) : (
          <div className="aspect-[500/345]" />
        )}
      </div>
      <div className="min-w-0">
        <p className="truncate font-semibold text-ink">{batch.name}</p>
        <p className="font-mono text-xs text-subtle">
          Batch {formatBatchCode(batch.batchCode)}
          {product && ` · ${product.genericName} ${product.strength}`}
        </p>
      </div>
    </div>
  );
}

export function batchOptionLabel(b: Pick<Batch, "name" | "batchCode" | "unassignedPacks">): string {
  return `${formatBatchCode(b.batchCode)} · ${b.name} (${b.unassignedPacks} unassigned)`;
}
