"use client";

import { useQuery } from "@tanstack/react-query";
import { useEffect, useState, type FormEvent } from "react";
import type { Address } from "viem";
import { simulateContract, writeContract } from "wagmi/actions";
import { pharmaTrackerAbi } from "@/generated";
import { useChainNow } from "@/hooks/useChainNow";
import { useRole } from "@/hooks/useRole";
import { useTx } from "@/hooks/useTx";
import { RETURN_STATUS_LABEL, ReturnStatus, batchStatus, type Batch, type PharmacyStock } from "@/lib/batches";
import { appConfig, requireContractAddress } from "@/lib/config";
import { friendlyError } from "@/lib/errors";
import { fetchAssignedBatchCodes } from "@/lib/events";
import { formatChainDate } from "@/lib/format";
import { publicClient } from "@/lib/viemClient";
import { wagmiConfig } from "@/lib/wagmi";
import { ConnectButton } from "../ConnectButton";
import { ConnectionProblem } from "../ConnectionProblem";
import { BatchLabel, BatchStatusBadge } from "../admin/shared";
import { TxStatus } from "../TxStatus";
import { Alert, Badge, Button, Card, Container, EmptyState, Input, Loading, PageHeader, StatCard } from "../ui";

interface Holding {
  batch: Batch;
  stock: PharmacyStock;
}

async function fetchHoldings(contract: Address, pharmacy: Address): Promise<Holding[]> {
  const codes = await fetchAssignedBatchCodes(contract, pharmacy);
  return Promise.all(
    codes.map(async (code) => {
      const [batch, stock] = await Promise.all([
        publicClient.readContract({ address: contract, abi: pharmaTrackerAbi, functionName: "getBatch", args: [code] }),
        publicClient.readContract({
          address: contract,
          abi: pharmaTrackerAbi,
          functionName: "getPharmacyStock",
          args: [code, pharmacy],
        }),
      ]);
      return { batch, stock };
    }),
  );
}

export function PharmacyApp() {
  const role = useRole();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!appConfig.contractAddress) {
    return (
      <Container className="py-16">
        <Alert tone="warn" title="Contract not configured">Set NEXT_PUBLIC_CONTRACT_ADDRESS in frontend/.env.</Alert>
      </Container>
    );
  }
  if (!mounted || role.isLoading) {
    return (
      <Container className="py-16">
        <Loading label="Checking wallet access…" />
      </Container>
    );
  }
  if (role.error) {
    return (
      <Container className="py-16">
        <ConnectionProblem error={role.error} onRetry={role.refetch} retrying={role.isRefetching} />
      </Container>
    );
  }
  if (!role.isPharmacy || !role.address) {
    return (
      <Container className="py-16">
        <Card className="mx-auto max-w-lg p-8 text-center">
          <h1 className="text-2xl font-bold tracking-tight text-ink">Access denied</h1>
          <p className="mt-2 text-sm text-muted">
            The pharmacy portal is only available to wallets approved by Celestra.
            {!role.isConnected && " Connect your pharmacy wallet to continue."}
          </p>
          {!role.isConnected && (
            <div className="mt-5 flex justify-center">
              <ConnectButton />
            </div>
          )}
        </Card>
      </Container>
    );
  }
  return <PharmacyStockView pharmacy={role.address} />;
}

function PharmacyStockView({ pharmacy }: { pharmacy: Address }) {
  const contract = appConfig.contractAddress;
  const holdings = useQuery({
    queryKey: ["pharmacyHoldings", contract, pharmacy],
    queryFn: () => (contract ? fetchHoldings(contract, pharmacy) : Promise.resolve([])),
    enabled: !!contract,
  });

  const now = useChainNow();
  const list = holdings.data ?? [];
  const held = list.reduce((n, h) => n + h.stock.assigned, 0);
  const expiredHeld = list.filter((h) => batchStatus(h.batch, now) !== "active").reduce((n, h) => n + h.stock.assigned, 0);
  const pending = list.filter((h) => h.stock.status === ReturnStatus.Requested).length;

  return (
    <>
      <PageHeader eyebrow="Pharmacy portal" title="My stock">
        Packs assigned to <span className="font-mono text-sm break-all">{pharmacy}</span>. Expired batches can be returned
        to Celestra.
      </PageHeader>
      <Container className="space-y-8 py-10">
        {holdings.isLoading ? (
          <Loading label="Reading your holdings from the blockchain…" />
        ) : holdings.isError ? (
          <Alert tone="bad" title="Could not load your stock">{friendlyError(holdings.error)}</Alert>
        ) : list.length === 0 ? (
          <EmptyState title="No stock yet">Packs assigned to you by Celestra will appear here.</EmptyState>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
              <StatCard label="Packs held" value={held} />
              <StatCard label="Expired or recalled" value={expiredHeld} />
              <StatCard label="Returns pending" value={pending} />
            </div>
            <div className="space-y-4">
              {list.map((h) => (
                <HoldingCard key={h.batch.batchCode.toString()} holding={h} />
              ))}
            </div>
          </>
        )}
      </Container>
    </>
  );
}

function HoldingCard({ holding }: { holding: Holding }) {
  const { batch, stock } = holding;
  const tx = useTx();
  const now = useChainNow();
  const [qty, setQty] = useState(String(stock.assigned));
  const status = batchStatus(batch, now);
  const isExpired = now > batch.expiryDate;
  const canRequest = isExpired && stock.assigned > 0 && stock.status !== ReturnStatus.Requested;
  const qtyNum = Number(qty);
  const qtyError =
    canRequest && (!Number.isInteger(qtyNum) || qtyNum < 1 || qtyNum > stock.assigned) ? `Enter 1 to ${stock.assigned}.` : null;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (!canRequest || qtyError) return;
    const contract = requireContractAddress();
    await tx.run(async ({ account, markSigning }) => {
      const { request } = await simulateContract(wagmiConfig, {
        address: contract,
        abi: pharmaTrackerAbi,
        functionName: "requestReturn",
        args: [batch.batchCode, qtyNum],
        account,
      });
      markSigning();
      return writeContract(wagmiConfig, request);
    });
  }

  const returnTone =
    stock.status === ReturnStatus.Requested
      ? "info"
      : stock.status === ReturnStatus.AcceptedByCompany
        ? "ok"
        : stock.status === ReturnStatus.Rejected
          ? "bad"
          : "neutral";

  return (
    <Card className="p-5">
      <div className="grid gap-4 md:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)_minmax(0,1.4fr)] md:items-center">
        <BatchLabel batch={batch} />
        <div className="text-sm">
          <div className="flex flex-wrap items-center gap-2">
            <BatchStatusBadge batch={batch} />
            {stock.status !== ReturnStatus.None && (
              <Badge tone={returnTone}>
                Return: {RETURN_STATUS_LABEL[stock.status]}
                {stock.status === ReturnStatus.Requested && ` (${stock.returnQuantity})`}
              </Badge>
            )}
          </div>
          <p className="mt-2 text-muted">
            Holding <strong className="text-ink tabular-nums">{stock.assigned}</strong> packs · EXP{" "}
            {formatChainDate(batch.expiryDate)}
          </p>
        </div>
        <div>
          {canRequest ? (
            <form onSubmit={onSubmit} className="flex items-start gap-2" noValidate>
              <div className="w-24">
                <label htmlFor={`rq-${batch.batchCode}`} className="sr-only">
                  Packs to return
                </label>
                <Input
                  id={`rq-${batch.batchCode}`}
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={stock.assigned}
                  value={qty}
                  onChange={(e) => setQty(e.target.value)}
                  aria-invalid={!!qtyError}
                />
              </div>
              <Button type="submit" loading={tx.busy} disabled={!!qtyError} className="h-11">
                Request return
              </Button>
            </form>
          ) : (
            <p className="text-sm text-muted">
              {stock.assigned === 0
                ? "No packs left to return."
                : stock.status === ReturnStatus.Requested
                  ? "Waiting for Celestra to review your return."
                  : status === "recalled" && !isExpired
                    ? `Recalled. Returns open after expiry on ${formatChainDate(batch.expiryDate)}.`
                    : `Returns open after expiry on ${formatChainDate(batch.expiryDate)}.`}
            </p>
          )}
          {qtyError && <p className="mt-1 text-sm text-bad">{qtyError}</p>}
        </div>
      </div>
      <TxStatus state={tx.state} successText="Return requested." />
    </Card>
  );
}
