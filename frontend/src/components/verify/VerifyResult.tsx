"use client";

import { useMemo, type ReactNode } from "react";
import { stripUnitsLabel } from "@/lib/catalog";
import { COMPANY, appConfig } from "@/lib/config";
import { formatChainDate, formatDateTime } from "@/lib/format";
import { formatBatchCode, formatPackId } from "@/lib/packId";
import { stripDate, stripSvg, svgDataUrl } from "@/lib/packArt";
import type { VerifyOutcome } from "@/lib/verify";
import { PackGallery } from "../PackGallery";
import { productGalleryImages } from "@/lib/gallery";
import { CategoryPill } from "../Product";
import { Badge, Button, Card, cx } from "../ui";

type Tone = "ok" | "warn" | "bad";

const toneStyles: Record<Tone, { panel: string; icon: string }> = {
  ok: { panel: "border-green-300 bg-ok-bg", icon: "bg-ok text-white" },
  warn: { panel: "border-amber-300 bg-warn-bg", icon: "bg-warn text-white" },
  bad: { panel: "border-red-300 bg-bad-bg", icon: "bg-bad text-white" },
};

function StatusIcon({ tone }: { tone: Tone }) {
  return (
    <span className={cx("flex size-12 shrink-0 items-center justify-center rounded-full", toneStyles[tone].icon)} aria-hidden="true">
      <svg viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        {tone === "ok" && <path d="M5 12.5l4.5 4.5L19 7.5" />}
        {tone === "warn" && <path d="M12 7v6M12 17h.01" />}
        {tone === "bad" && <path d="M7 7l10 10M17 7L7 17" />}
      </svg>
    </span>
  );
}

function Banner({ tone, title, children }: { tone: Tone; title: string; children: ReactNode }) {
  return (
    <div role={tone === "bad" ? "alert" : "status"} className={cx("flex gap-4 rounded-2xl border-2 p-5 sm:p-6", toneStyles[tone].panel)}>
      <StatusIcon tone={tone} />
      <div>
        <h2 className="text-xl font-bold tracking-tight text-ink">{title}</h2>
        <div className="mt-1 text-sm leading-relaxed text-ink/85">{children}</div>
      </div>
    </div>
  );
}

export function VerifyResult({
  outcome,
  scannedPackId,
  onReset,
}: {
  outcome: VerifyOutcome;
  /** Pack ID from a scanned QR (?pack=), if any. */
  scannedPackId: string | null;
  onReset: () => void;
}) {
  // This pack's own label (secret still covered), to compare with the strip in hand.
  const stripSrc = useMemo(() => {
    if (outcome.kind === "invalid" || !outcome.product) return undefined;
    const packId = formatPackId(outcome.batchCode, outcome.serial);
    return svgDataUrl(
      stripSvg(outcome.product, {
        packId,
        batchNo: formatBatchCode(outcome.batchCode),
        serialNo: outcome.serial.toString().padStart(3, "0"),
        mfg: stripDate(outcome.batch.manufactureDate),
        exp: stripDate(outcome.batch.expiryDate),
        qrText: `${appConfig.siteUrl}/verify?pack=${encodeURIComponent(packId)}`,
        secret: null,
      }),
    );
  }, [outcome]);

  if (outcome.kind === "invalid") {
    return (
      <div className="space-y-5">
        <Banner tone="bad" title="Code not recognised">
          <p className="font-semibold">This code does not match our registry. Do not use this product.</p>
          <p className="mt-2">
            Check that you typed the code exactly as printed. If it still fails, keep the pack and contact us at{" "}
            <a className="font-semibold underline" href={`mailto:${COMPANY.email}`}>
              {COMPANY.email}
            </a>
            .
          </p>
        </Banner>
        <Button variant="secondary" onClick={onReset}>
          Try again
        </Button>
      </div>
    );
  }

  const { batch, product, scan, imageVerified, batchCode, serial } = outcome;
  const packId = formatPackId(batchCode, serial);
  const expiry = formatChainDate(batch.expiryDate);

  const banner: Record<typeof outcome.kind, { tone: Tone; title: string; body: ReactNode }> = {
    recalled: {
      tone: "bad",
      title: "Recalled batch: do not use",
      body: (
        <p>
          {COMPANY.shortName} has recalled batch {formatBatchCode(batchCode)}. Do not use this product. Return it to
          your pharmacy for a replacement.
        </p>
      ),
    },
    expired: {
      tone: "warn",
      title: "Genuine, but expired",
      body: (
        <p>
          This pack is registered, but its batch expired on <strong>{expiry}</strong>. Do not use it. Return it to your
          pharmacy.
        </p>
      ),
    },
    authentic: {
      tone: "ok",
      title: "Authentic Celestra pack",
      body: <p>This code matches our on-chain registry and this is the first time it has been checked.</p>,
    },
    repeat: {
      tone: "warn",
      title: "Authentic code, already verified",
      body: (
        <p>
          This code is genuine and was first verified on{" "}
          <strong>{scan?.firstVerifiedAt ? formatDateTime(scan.firstVerifiedAt) : "an earlier date"}</strong>. It has
          now been checked <strong>{scan?.count ?? 2} times</strong>. If you didn&apos;t verify it yourself, contact us
          at{" "}
          <a className="font-semibold underline" href={`mailto:${COMPANY.email}`}>
            {COMPANY.email}
          </a>
          .
        </p>
      ),
    },
  };
  const b = banner[outcome.kind];

  const rows: [string, ReactNode][] = [
    ["Pack ID", <span key="p" className="font-mono">{packId}</span>],
    ["Batch No.", <span key="b" className="font-mono">{formatBatchCode(batchCode)}</span>],
    ["Serial No.", <span key="s" className="font-mono">{serial.toString().padStart(3, "0")}</span>],
    ...(product ? ([["Label pack", `Strip of ${stripUnitsLabel(product)}`]] as [string, ReactNode][]) : []),
    ["Manufactured", formatChainDate(batch.manufactureDate)],
    ["Expires", expiry],
    ["Manufacturer", batch.manufacturer],
  ];

  return (
    <div className="@container space-y-5">
      <Banner tone={b.tone} title={b.title}>
        {b.body}
      </Banner>

      {scannedPackId && scannedPackId !== packId && (
        <p className="rounded-lg border border-amber-300 bg-warn-bg px-4 py-3 text-sm text-ink">
          The QR code you scanned is for pack <strong className="font-mono">{scannedPackId}</strong>, but this secret
          code belongs to pack <strong className="font-mono">{packId}</strong>. Check that the code and the QR are on the
          same strip.
        </p>
      )}

      {scan === null && (
        <p className="text-sm text-muted">
          The on-chain check succeeded, but we could not record this check. Repeat-check history may be incomplete.
        </p>
      )}

      <Card className="grid grid-cols-1 gap-6 p-5 @2xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] sm:p-6">
        <div>
          {product ? (
            <PackGallery images={productGalleryImages(product, stripSrc)} priority />
          ) : (
            <div className="flex aspect-[500/345] items-center justify-center rounded-2xl bg-canvas text-sm text-muted">
              No image
            </div>
          )}
          <div className="mt-3">
            {imageVerified === true && <Badge tone="ok">✓ Box image verified on-chain</Badge>}
            {imageVerified === false && <Badge tone="warn">Image could not be verified</Badge>}
          </div>
        </div>
        <div>
          {product && <CategoryPill category={product.category} />}
          <h3 className="mt-2 text-2xl font-bold tracking-tight text-ink">{product?.brand ?? batch.name}</h3>
          {product && (
            <p className="text-muted">
              {product.genericName} · {product.strength}
            </p>
          )}
          <dl className="mt-5 divide-y divide-line border-y border-line text-sm">
            {rows.map(([k, v]) => (
              <div key={k} className="flex justify-between gap-4 py-2.5">
                <dt className="text-subtle">{k}</dt>
                <dd className="text-right font-semibold text-ink">{v}</dd>
              </div>
            ))}
          </dl>
        </div>
      </Card>

      <Button variant="secondary" onClick={onReset}>
        Check another pack
      </Button>
    </div>
  );
}
