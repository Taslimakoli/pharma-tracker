"use client";

import { useMemo, useState, type FormEvent } from "react";
import type { Address } from "viem";
import { simulateContract, writeContract } from "wagmi/actions";
import { pharmaTrackerAbi, useReadPharmaTrackerGetPharmacyStock } from "@/generated";
import { useAllBatches } from "@/hooks/useAllBatches";
import { useChainNow } from "@/hooks/useChainNow";
import { usePharmacies } from "@/hooks/usePharmacies";
import { useTx } from "@/hooks/useTx";
import { batchStatus } from "@/lib/batches";
import { appConfig, requireContractAddress } from "@/lib/config";
import { friendlyError } from "@/lib/errors";
import { formatChainDate } from "@/lib/format";
import { wagmiConfig } from "@/lib/wagmi";
import { TxStatus } from "../TxStatus";
import { Alert, Button, Card, EmptyState, Field, Input, Loading, SectionTitle, Select } from "../ui";
import { batchOptionLabel } from "./shared";

export function Custody() {
  const batches = useAllBatches();
  const pharmacies = usePharmacies();
  const tx = useTx();
  const now = useChainNow();
  const [batchKey, setBatchKey] = useState("");
  const [pharmacy, setPharmacy] = useState("");
  const [qty, setQty] = useState("10");

  const assignable = useMemo(
    () => (batches.data ?? []).filter((b) => batchStatus(b, now) === "active" && b.unassignedPacks > 0),
    [batches.data, now],
  );
  const approved = (pharmacies.data ?? []).filter((p) => p.allowed);
  const batch = assignable.find((b) => b.batchCode.toString() === batchKey);
  const pharmacyAddr = approved.find((p) => p.address === pharmacy)?.address;

  const holding = useReadPharmaTrackerGetPharmacyStock({
    address: appConfig.contractAddress ?? undefined,
    args: batch && pharmacyAddr ? [batch.batchCode, pharmacyAddr] : undefined,
    query: { enabled: !!batch && !!pharmacyAddr },
  });

  const qtyNum = Number(qty);
  const qtyError =
    batch && (!Number.isInteger(qtyNum) || qtyNum < 1 || qtyNum > batch.unassignedPacks)
      ? `Enter 1 to ${batch.unassignedPacks}.`
      : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!batch || !pharmacyAddr || qtyError) return;
    const contract = requireContractAddress();
    const target: Address = pharmacyAddr;
    await tx.run(async ({ account, markSigning }) => {
      const { request } = await simulateContract(wagmiConfig, {
        address: contract,
        abi: pharmaTrackerAbi,
        functionName: "assignToPharmacy",
        args: [batch.batchCode, target, qtyNum],
        account,
      });
      markSigning();
      return writeContract(wagmiConfig, request);
    });
  }

  if (batches.isLoading || pharmacies.isLoading) return <Loading />;
  if (batches.isError || pharmacies.isError) {
    return <Alert tone="bad">{friendlyError(batches.error ?? pharmacies.error)}</Alert>;
  }

  return (
    <div className="max-w-2xl">
      <SectionTitle title="Assign packs to a pharmacy">
        Moves packs from a batch&apos;s unassigned pool into a pharmacy&apos;s custody. Only active, unexpired batches can
        be assigned.
      </SectionTitle>
      {assignable.length === 0 || approved.length === 0 ? (
        <EmptyState title={assignable.length === 0 ? "No assignable batches" : "No approved pharmacies"}>
          {assignable.length === 0
            ? "List a batch first, or check that existing batches still have unassigned packs."
            : "Approve a pharmacy in the Pharmacies tab first."}
        </EmptyState>
      ) : (
        <Card className="p-5 sm:p-6">
          <form onSubmit={onSubmit} className="space-y-5" noValidate>
            <Field label="Batch" htmlFor="cu-batch" hint={batch ? `Expires ${formatChainDate(batch.expiryDate)}` : undefined}>
              <Select id="cu-batch" value={batchKey} onChange={(e) => setBatchKey(e.target.value)}>
                <option value="">Select a batch…</option>
                {assignable.map((b) => (
                  <option key={b.batchCode.toString()} value={b.batchCode.toString()}>
                    {batchOptionLabel(b)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field
              label="Pharmacy"
              htmlFor="cu-pharmacy"
              hint={holding.data ? `Currently holds ${holding.data.assigned} packs of this batch.` : undefined}
            >
              <Select id="cu-pharmacy" value={pharmacy} onChange={(e) => setPharmacy(e.target.value)} className="font-mono">
                <option value="">Select a pharmacy…</option>
                {approved.map((p) => (
                  <option key={p.address} value={p.address}>
                    {p.address}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Quantity (packs)" htmlFor="cu-qty" error={qtyError}>
              <Input
                id="cu-qty"
                type="number"
                inputMode="numeric"
                min={1}
                max={batch?.unassignedPacks}
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </Field>
            <Button type="submit" loading={tx.busy} disabled={!batch || !pharmacyAddr || !!qtyError}>
              Assign packs
            </Button>
          </form>
          <TxStatus state={tx.state} successText="Packs assigned." />
        </Card>
      )}
    </div>
  );
}
