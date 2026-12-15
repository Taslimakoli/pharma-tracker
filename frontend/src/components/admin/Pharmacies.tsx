"use client";

import { useState, type FormEvent } from "react";
import { getAddress, isAddress, type Address } from "viem";
import { simulateContract, writeContract } from "wagmi/actions";
import { pharmaTrackerAbi } from "@/generated";
import { usePharmacies } from "@/hooks/usePharmacies";
import { useTx } from "@/hooks/useTx";
import { requireContractAddress } from "@/lib/config";
import { friendlyError } from "@/lib/errors";
import { wagmiConfig } from "@/lib/wagmi";
import { TxStatus } from "../TxStatus";
import { Alert, Button, Card, EmptyState, Field, Input, Loading, SectionTitle } from "../ui";

export function Pharmacies() {
  const pharmacies = usePharmacies();
  const tx = useTx();
  const [input, setInput] = useState("");
  const [inputError, setInputError] = useState<string | null>(null);
  const [acting, setActing] = useState<Address | null>(null);

  async function setPharmacy(address: Address, allowed: boolean) {
    setActing(address);
    const contract = requireContractAddress();
    const receipt = await tx.run(async ({ account, markSigning }) => {
      const { request } = await simulateContract(wagmiConfig, {
        address: contract,
        abi: pharmaTrackerAbi,
        functionName: "setPharmacy",
        args: [address, allowed],
        account,
      });
      markSigning();
      return writeContract(wagmiConfig, request);
    });
    setActing(null);
    if (receipt && allowed) setInput("");
  }

  function onAdd(e: FormEvent) {
    e.preventDefault();
    const value = input.trim();
    if (!isAddress(value)) {
      setInputError("Enter a valid wallet address (0x followed by 40 hex characters).");
      return;
    }
    setInputError(null);
    void setPharmacy(getAddress(value), true);
  }

  const approved = (pharmacies.data ?? []).filter((p) => p.allowed);
  const revoked = (pharmacies.data ?? []).filter((p) => !p.allowed);

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div>
        <SectionTitle title="Approve a pharmacy">Approved wallets can receive packs and request returns.</SectionTitle>
        <Card className="p-5">
          <form onSubmit={onAdd} className="space-y-4" noValidate>
            <Field label="Pharmacy wallet address" htmlFor="ph-address" error={inputError}>
              <Input
                id="ph-address"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder="0x…"
                autoComplete="off"
                spellCheck={false}
                className="font-mono"
              />
            </Field>
            <Button type="submit" loading={tx.busy && acting !== null && acting.toLowerCase() === input.trim().toLowerCase()} disabled={tx.busy}>
              Approve pharmacy
            </Button>
          </form>
          <TxStatus state={tx.state} />
        </Card>
      </div>

      <div>
        <SectionTitle title={`Approved pharmacies (${approved.length})`}>Built from PharmacyUpdated events.</SectionTitle>
        {pharmacies.isLoading ? (
          <Loading label="Reading pharmacy events…" />
        ) : pharmacies.isError ? (
          <Alert tone="bad">{friendlyError(pharmacies.error)}</Alert>
        ) : approved.length === 0 ? (
          <EmptyState title="No approved pharmacies">Approve a wallet address to get started.</EmptyState>
        ) : (
          <Card className="divide-y divide-line">
            {approved.map((p) => (
              <div key={p.address} className="flex flex-wrap items-center justify-between gap-3 p-4">
                <span className="font-mono text-sm break-all text-ink">{p.address}</span>
                <Button
                  size="sm"
                  variant="secondary"
                  loading={tx.busy && acting === p.address}
                  disabled={tx.busy}
                  onClick={() => setPharmacy(p.address, false)}
                >
                  Remove
                </Button>
              </div>
            ))}
          </Card>
        )}
        {revoked.length > 0 && (
          <details className="mt-4 text-sm">
            <summary className="cursor-pointer font-semibold text-muted">Removed pharmacies ({revoked.length})</summary>
            <ul className="mt-2 space-y-2">
              {revoked.map((p) => (
                <li key={p.address} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-canvas px-3 py-2">
                  <span className="font-mono text-xs break-all text-muted">{p.address}</span>
                  <Button size="sm" variant="ghost" disabled={tx.busy} onClick={() => setPharmacy(p.address, true)}>
                    Re-approve
                  </Button>
                </li>
              ))}
            </ul>
          </details>
        )}
      </div>
    </div>
  );
}
