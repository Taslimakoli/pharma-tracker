"use client";

import { useEffect, useState } from "react";
import { useRole } from "@/hooks/useRole";
import { appConfig } from "@/lib/config";
import { shortAddress } from "@/lib/format";
import { ConnectButton } from "../ConnectButton";
import { ConnectionProblem } from "../ConnectionProblem";
import { Alert, Card, Container, Loading, cx } from "../ui";
import { AcceptAdminCard, AdminTransfer } from "./AdminTransfer";
import { AdminSessionProvider } from "./AdminSession";
import { Custody } from "./Custody";
import { Dashboard } from "./Dashboard";
import { Inventory } from "./Inventory";
import { ListBatch } from "./ListBatch";
import { Pharmacies } from "./Pharmacies";
import { Returns, usePendingReturns } from "./Returns";

export const ADMIN_TABS = [
  ["dashboard", "Dashboard"],
  ["list", "List batch"],
  ["returns", "Returns"],
  ["inventory", "Inventory"],
  ["pharmacies", "Pharmacies"],
  ["custody", "Custody"],
  ["role", "Admin role"],
] as const;
export type AdminTab = (typeof ADMIN_TABS)[number][0];

export function AdminApp() {
  const role = useRole();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  if (!appConfig.contractAddress) {
    return (
      <Container className="py-16">
        <Alert tone="warn" title="Contract not configured">
          Set NEXT_PUBLIC_CONTRACT_ADDRESS in frontend/.env and restart the dev server.
        </Alert>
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
  if (!role.isAdmin) {
    return (
      <AdminSignIn
        isConnected={role.isConnected}
        connected={role.address}
        adminAddress={role.adminAddress}
        isPendingAdmin={role.isPendingAdmin}
      />
    );
  }

  return (
    <AdminSessionProvider>
      <AdminShell />
    </AdminSessionProvider>
  );
}

function AdminShell() {
  const [tab, setTab] = useState<AdminTab>("dashboard");
  const pendingReturns = usePendingReturns();
  const pendingCount = pendingReturns.data?.length ?? 0;

  return (
    <>
      <div className="no-print border-b border-line bg-canvas">
        <Container className="pt-8">
          <p className="text-xs font-semibold tracking-[0.14em] text-brand-700 uppercase">Company admin</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Supply chain console</h1>
          <nav role="tablist" aria-label="Admin sections" className="-mb-px mt-6 flex gap-1 overflow-x-auto">
            {ADMIN_TABS.map(([id, label]) => (
              <button
                key={id}
                role="tab"
                aria-selected={tab === id}
                onClick={() => setTab(id)}
                className={cx(
                  "inline-flex shrink-0 items-center gap-2 border-b-2 px-3 py-3 text-sm font-semibold whitespace-nowrap transition",
                  tab === id ? "border-brand-700 text-brand-800" : "border-transparent text-muted hover:text-ink",
                )}
              >
                {label}
                {id === "returns" && pendingCount > 0 && (
                  <span className="rounded-full bg-warn px-1.5 py-0.5 text-[11px] leading-none font-bold text-white">
                    {pendingCount}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </Container>
      </div>
      <Container className="py-8">
        {/* ListBatch stays mounted so freshly generated secrets survive a tab switch. */}
        <div hidden={tab !== "list"}>
          <ListBatch />
        </div>
        {tab === "dashboard" && <Dashboard onNavigate={setTab} />}
        {tab === "returns" && <Returns />}
        {tab === "inventory" && <Inventory />}
        {tab === "pharmacies" && <Pharmacies />}
        {tab === "custody" && <Custody />}
        {tab === "role" && <AdminTransfer />}
      </Container>
    </>
  );
}

function AdminSignIn({
  isConnected,
  connected,
  adminAddress,
  isPendingAdmin,
}: {
  isConnected: boolean;
  connected?: string;
  adminAddress?: string;
  isPendingAdmin: boolean;
}) {
  return (
    <Container className="py-16">
      <div className="mx-auto max-w-lg space-y-5">
        <Card className="p-6 text-center sm:p-8">
          <span
            className={cx(
              "mx-auto flex size-12 items-center justify-center rounded-full",
              isConnected ? "bg-bad-bg text-bad" : "bg-brand-50 text-brand-700",
            )}
            aria-hidden="true"
          >
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2">
              <rect x="5" y="11" width="14" height="9" rx="2" />
              <path d="M8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
          </span>
          <h1 className="mt-4 text-2xl font-bold tracking-tight text-ink">
            {isConnected ? "Access denied" : "Admin sign-in"}
          </h1>
          {isConnected ? (
            <p className="mt-2 text-sm text-muted">
              This area is only available to the Celestra admin wallet. You are connected as{" "}
              <span className="font-mono text-ink">{connected ? shortAddress(connected) : "?"}</span>
              {adminAddress && (
                <>
                  , but the admin is <span className="font-mono text-ink">{shortAddress(adminAddress)}</span>. Switch to
                  that account in your wallet.
                </>
              )}
            </p>
          ) : (
            <>
              <p className="mt-2 text-sm text-muted">
                Connect the company admin wallet to list batches, review returns and manage pharmacies.
              </p>
              {adminAddress && (
                <p className="mt-3 rounded-lg bg-canvas px-3 py-2 text-xs text-muted">
                  Admin wallet: <span className="font-mono text-ink">{shortAddress(adminAddress)}</span>
                  {appConfig.chain.id === 31337 && " (on a local Hardhat node this is Account #0, the deployer)"}
                </p>
              )}
              <div className="mt-5 flex justify-center">
                <ConnectButton />
              </div>
            </>
          )}
        </Card>
        {isPendingAdmin && <AcceptAdminCard />}
      </div>
    </Container>
  );
}
