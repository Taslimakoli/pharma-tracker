"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { parseEther, parseEventLogs } from "viem";
import { simulateContract, writeContract } from "wagmi/actions";
import { pharmaTrackerAbi, useReadPharmaTrackerMaxShelfLifeDays } from "@/generated";
import { useTx } from "@/hooks/useTx";
import { apiErrorSchema, type UploadBatchBody } from "@/lib/apiSchemas";
import { fetchBatch } from "@/lib/batches";
import { CATEGORY_LIST, PRODUCTS, getProduct, stripUnitsLabel, unitsLabel, type Product } from "@/lib/catalog";
import { buildPackProofs, generatePackCodes, type PackCode, type PackProof } from "@/lib/codes";
import { COMPANY, DEFAULT_SHELF_LIFE_DAYS, PACKS_PER_BATCH, appConfig, requireContractAddress } from "@/lib/config";
import { friendlyError } from "@/lib/errors";
import { formatEth } from "@/lib/format";
import { hashImageUrl } from "@/lib/imageHash";
import { formatBatchCode } from "@/lib/packId";
import { wagmiConfig } from "@/lib/wagmi";
import { PackGallery } from "../PackGallery";
import { productGalleryImages } from "@/lib/gallery";
import { CategoryPill } from "../Product";
import { TxStatus } from "../TxStatus";
import { Alert, Button, Card, Field, Input, SectionTitle, Select } from "../ui";
import { useAdminSession } from "./AdminSession";
import { LabelSheet } from "./LabelSheet";

/** Everything about a just-listed batch, held only in this component's memory. */
export interface ListedBatch {
  batchCode: bigint;
  product: Product;
  codes: PackCode[];
  proofs: PackProof[];
  manufactureDate: number;
  expiryDate: number;
}

type UploadState = { status: "idle" | "uploading" | "done" } | { status: "error"; message: string };

export function ListBatch() {
  const tx = useTx();
  const { ensureSession, adminFetch } = useAdminSession();
  const maxShelf = useReadPharmaTrackerMaxShelfLifeDays({ address: appConfig.contractAddress ?? undefined });

  const [slug, setSlug] = useState(PRODUCTS[0]?.slug ?? "");
  const [shelfLife, setShelfLife] = useState(String(DEFAULT_SHELF_LIFE_DAYS));
  const [price, setPrice] = useState("0.001");
  const [prepError, setPrepError] = useState<string | null>(null);
  const [preparing, setPreparing] = useState(false);
  const [listed, setListed] = useState<ListedBatch | null>(null);
  const [upload, setUpload] = useState<UploadState>({ status: "idle" });

  const product = getProduct(slug);
  const maxDays = maxShelf.data ? Number(maxShelf.data) : 3650;

  const validation = useMemo(() => {
    const errors: { shelfLife?: string; price?: string } = {};
    const days = Number(shelfLife);
    if (!Number.isInteger(days) || days < 1 || days > maxDays) errors.shelfLife = `Enter whole days from 1 to ${maxDays}.`;
    try {
      if (parseEther(price) <= 0n) errors.price = "Price must be greater than zero.";
    } catch {
      errors.price = "Enter a valid ETH amount, e.g. 0.001.";
    }
    return errors;
  }, [shelfLife, price, maxDays]);

  // Warn before leaving while unrecoverable secrets are on screen.
  useEffect(() => {
    if (!listed) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [listed]);

  async function uploadProofs(batch: ListedBatch) {
    setUpload({ status: "uploading" });
    const body: UploadBatchBody = {
      batchCode: Number(batch.batchCode),
      productSlug: batch.product.slug,
      packs: batch.proofs.map((p) => ({ serial: p.serial, codeHash: p.codeHash, proof: p.proof })),
    };
    try {
      const res = await adminFetch("/api/batches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!res.ok) {
        const err = apiErrorSchema.safeParse(await res.json().catch(() => null));
        throw new Error(err.success ? err.data.error : `Upload failed (${res.status}).`);
      }
      setUpload({ status: "done" });
    } catch (err) {
      setUpload({ status: "error", message: friendlyError(err) });
    }
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!product || validation.shelfLife || validation.price) return;
    setPrepError(null);
    tx.reset();

    let codes: PackCode[];
    let proofs: PackProof[];
    let root: `0x${string}`;
    let imageHash: `0x${string}`;
    try {
      setPreparing(true);
      // Sign the backend session first so the proof upload right after the tx needs no extra prompt.
      await ensureSession();
      imageHash = await hashImageUrl(product.image);
      codes = generatePackCodes(PACKS_PER_BATCH);
      ({ root, proofs } = buildPackProofs(codes));
    } catch (err) {
      setPrepError(friendlyError(err));
      return;
    } finally {
      setPreparing(false);
    }

    const contract = requireContractAddress();
    const receipt = await tx.run(async ({ account, markSigning }) => {
      const { request } = await simulateContract(wagmiConfig, {
        address: contract,
        abi: pharmaTrackerAbi,
        functionName: "listBatch",
        args: [
          {
            manufacturer: COMPANY.name,
            name: product.brand,
            imageHash,
            merkleRoot: root,
            shelfLifeDays: BigInt(shelfLife),
            price: parseEther(price),
            packCount: PACKS_PER_BATCH,
          },
        ],
        account,
      });
      markSigning();
      return writeContract(wagmiConfig, request);
    });
    if (!receipt) return;

    const [event] = parseEventLogs({ abi: pharmaTrackerAbi, logs: receipt.logs, eventName: "BatchListed" });
    if (!event) {
      setPrepError("The transaction succeeded but no BatchListed event was found.");
      return;
    }
    const onchain = await fetchBatch(contract, event.args.batchCode);
    const batch: ListedBatch = {
      batchCode: event.args.batchCode,
      product,
      codes,
      proofs,
      manufactureDate: onchain.manufactureDate,
      expiryDate: onchain.expiryDate,
    };
    setListed(batch);
    await uploadProofs(batch);
  }

  function finish() {
    const ok = window.confirm(
      "Have you printed the labels and saved the CSV? The secret codes will be erased from this page and cannot be recovered.",
    );
    if (!ok) return;
    setListed(null);
    setUpload({ status: "idle" });
    tx.reset();
  }

  if (listed) {
    return (
      <div className="space-y-6">
        <div className="no-print space-y-4">
          <Alert tone="warn" title={`Batch ${formatBatchCode(listed.batchCode)} listed: save the secret codes now`}>
            These {listed.codes.length} secret codes exist only on this screen. They are not stored anywhere and{" "}
            <strong>cannot be recovered</strong> once you leave or press Done. Print the labels and download the CSV
            before continuing.
          </Alert>
          {upload.status === "uploading" && <Alert tone="info">Uploading pack proofs to the verification server…</Alert>}
          {upload.status === "done" && (
            <Alert tone="ok">Pack proofs uploaded. Customers can now verify these packs.</Alert>
          )}
          {upload.status === "error" && (
            <Alert tone="bad" title="Proof upload failed: customers cannot verify this batch yet">
              <p>{upload.message}</p>
              <Button className="mt-3" size="sm" onClick={() => uploadProofs(listed)}>
                Retry upload
              </Button>
            </Alert>
          )}
        </div>
        <LabelSheet batch={listed} onDone={finish} />
      </div>
    );
  }

  const busy = preparing || tx.busy;

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div>
        <SectionTitle title="List a new batch">
          Generates {PACKS_PER_BATCH} secret codes in this browser, one per label pack (strip), publishes their Merkle root on-chain and uploads
          only hashes and proofs to the server.
        </SectionTitle>
        <Card className="p-5 sm:p-6">
          <form onSubmit={onSubmit} className="space-y-5" noValidate>
            <Field label="Product" htmlFor="lb-product">
              <Select id="lb-product" value={slug} onChange={(e) => setSlug(e.target.value)} disabled={busy}>
                {CATEGORY_LIST.map((c) => (
                  <optgroup key={c} label={c}>
                    {PRODUCTS.filter((p) => p.category === c).map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.brand} ({p.genericName} {p.strength})
                      </option>
                    ))}
                  </optgroup>
                ))}
              </Select>
            </Field>

            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Name (on-chain)" htmlFor="lb-name">
                <Input id="lb-name" value={product?.brand ?? ""} readOnly disabled />
              </Field>
              <Field label="Manufacturer" htmlFor="lb-mfr">
                <Input id="lb-mfr" value={COMPANY.name} readOnly disabled />
              </Field>
              <Field
                label="Shelf life (days)"
                htmlFor="lb-shelf"
                hint={`Expiry is counted from the listing time. Max ${maxDays} days.`}
                error={validation.shelfLife}
              >
                <Input
                  id="lb-shelf"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={maxDays}
                  value={shelfLife}
                  onChange={(e) => setShelfLife(e.target.value)}
                  disabled={busy}
                />
              </Field>
              <Field label="Price per label pack (ETH)" htmlFor="lb-price" error={validation.price}>
                <Input
                  id="lb-price"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value.trim())}
                  disabled={busy}
                />
              </Field>
            </div>

            <p className="rounded-lg bg-canvas px-3 py-2 text-sm text-muted">
              Each batch is <strong className="text-ink">{PACKS_PER_BATCH} label packs</strong>
              {product && (
                <>
                  {" "}
                  (strips of {stripUnitsLabel(product).toLowerCase()}, {PACKS_PER_BATCH / (product.unitsPerPack / product.unitsPerStrip)}{" "}
                  boxes of {unitsLabel(product).toLowerCase()})
                </>
              )}
              . Every strip gets its own Pack ID, QR code and scratch-off secret code.
            </p>

            <Button type="submit" size="lg" className="w-full" loading={busy} disabled={!!validation.shelfLife || !!validation.price}>
              {preparing ? "Preparing codes…" : "Generate codes & list batch"}
            </Button>
            {prepError && <Alert tone="bad">{prepError}</Alert>}
            <TxStatus state={tx.state} successText="Batch listed on-chain." />
          </form>
        </Card>
      </div>

      {product && (
        <aside aria-label="Selected product">
          <Card className="overflow-hidden">
            <div className="p-4">
              <PackGallery key={product.slug} images={productGalleryImages(product)} />
            </div>
            <div className="p-5">
              <CategoryPill category={product.category} />
              <p className="mt-2 text-lg font-bold text-ink">{product.brand}</p>
              <p className="text-sm text-muted">
                {product.genericName} · {product.strength}
              </p>
              <p className="mt-3 text-sm text-muted">
                Main box: <strong className="text-ink">{unitsLabel(product)}</strong> · Label pack:{" "}
                <strong className="text-ink">{stripUnitsLabel(product)}</strong>
              </p>
              <p className="mt-3 text-xs text-subtle">
                The box image file&apos;s keccak256 hash is stored on-chain so customers can confirm the product picture.
              </p>
              {!validation.price && (
                <p className="mt-3 text-sm text-muted">
                  Batch value: <strong className="text-ink">{formatEth(parseEther(price) * BigInt(PACKS_PER_BATCH))}</strong>
                </p>
              )}
            </div>
          </Card>
        </aside>
      )}
    </div>
  );
}
