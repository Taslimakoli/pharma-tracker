"use client";

import { useEffect, useState } from "react";
import { stripUnitsLabel, unitsLabel } from "@/lib/catalog";
import { formatSecret } from "@/lib/codes";
import { COMPANY, appConfig } from "@/lib/config";
import { STRIP_SIZE, stripDate, stripSvg, svgDataUrl } from "@/lib/packArt";
import { formatBatchCode, formatPackId } from "@/lib/packId";
import { PackGallery } from "../PackGallery";
import { productGalleryImages } from "@/lib/gallery";
import { Button, Loading } from "../ui";
import type { ListedBatch } from "./ListBatch";

/** The public QR holds only the Pack ID URL, never the secret. */
function verifyUrl(packId: string): string {
  return `${appConfig.siteUrl}/verify?pack=${encodeURIComponent(packId)}`;
}

function downloadCsv(batch: ListedBatch) {
  const lines = ["pack_id,serial,secret_code"];
  for (const c of batch.codes) lines.push(`${formatPackId(batch.batchCode, c.serial)},${c.serial},${formatSecret(c.secret)}`);
  const blob = new Blob([lines.join("\r\n") + "\r\n"], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `celestra-batch-${batch.batchCode.toString().padStart(4, "0")}-secret-codes.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function LabelSheet({ batch, onDone }: { batch: ListedBatch; onDone: () => void }) {
  const { product } = batch;
  const [labels, setLabels] = useState<{ serial: number; packId: string; src: string }[] | null>(null);
  const [artError, setArtError] = useState<string | null>(null);

  // Drawn in memory only: each label is an SVG data URL, never saved or sent anywhere.
  useEffect(() => {
    try {
      const mfg = stripDate(batch.manufactureDate);
      const exp = stripDate(batch.expiryDate);
      setLabels(
        batch.codes.map((c) => {
          const packId = formatPackId(batch.batchCode, c.serial);
          const svg = stripSvg(product, {
            packId,
            batchNo: formatBatchCode(batch.batchCode),
            serialNo: c.serial.toString().padStart(3, "0"),
            mfg,
            exp,
            qrText: verifyUrl(packId),
            secret: formatSecret(c.secret),
          });
          return { serial: c.serial, packId, src: svgDataUrl(svg) };
        }),
      );
    } catch {
      setArtError("Could not draw the pack labels.");
    }
  }, [batch, product]);

  return (
    <section aria-label="Printable pack labels">
      <div className="no-print mb-5 flex flex-wrap items-center gap-3">
        <Button onClick={() => window.print()} disabled={!labels}>
          Print labels
        </Button>
        <Button variant="secondary" onClick={() => downloadCsv(batch)}>
          Download CSV (Pack ID + secret)
        </Button>
        <Button variant="ghost" onClick={onDone}>
          Done, erase secrets
        </Button>
      </div>

      <div className="no-print mb-5 grid items-center gap-4 rounded-2xl border border-line bg-white p-4 sm:grid-cols-[minmax(0,0.8fr)_minmax(0,1fr)]">
        <PackGallery images={productGalleryImages(product)} />
        <p className="text-sm leading-relaxed text-muted">
          <strong className="text-ink">{product.brand}</strong>: main box of {unitsLabel(product).toLowerCase()}, packed
          as label packs of {stripUnitsLabel(product).toLowerCase()}. Below is one printed label pack per Pack ID, each
          with its batch and serial number, a small QR code that opens the Verify page, and its secret code under the
          scratch-off panel.
        </p>
      </div>

      {artError && <p className="no-print mb-4 text-sm text-bad">{artError}</p>}
      {!labels && !artError && <Loading label="Drawing pack labels…" />}

      {labels && (
        <div className="print-sheet grid gap-4 md:grid-cols-2">
          {labels.map((l) => (
            <figure key={l.serial} className="print-label">
              {/* eslint-disable-next-line @next/next/no-img-element -- generated in-memory SVG label */}
              <img
                src={l.src}
                alt={`Label pack ${l.packId}`}
                width={STRIP_SIZE.width}
                height={STRIP_SIZE.height}
                className="h-auto w-full"
              />
            </figure>
          ))}
        </div>
      )}
      <p className="no-print mt-4 text-xs text-subtle">
        Apply scratch-off foil over the silver panel after printing. {COMPANY.name} never stores these codes.
      </p>
    </section>
  );
}
