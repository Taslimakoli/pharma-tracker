"use client";

import { useState, type FormEvent } from "react";
import { getAddress, isAddress } from "viem";
import { simulateContract, writeContract } from "wagmi/actions";
import { pharmaTrackerAbi } from "@/generated";
import { useRole } from "@/hooks/useRole";
import { useTx } from "@/hooks/useTx";
import { requireContractAddress } from "@/lib/config";
import { wagmiConfig } from "@/lib/wagmi";
import { TxStatus } from "../TxStatus";
import { Alert, Button, Card, Field, Input, SectionTitle } from "../ui";

export function AdminTransfer() {
  const role = useRole();
  const tx = useTx();
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    const value = input.trim();
    if (!isAddress(value)) {
      setError("Enter a valid wallet address.");
      return;
    }
    setError(null);
    const contract = requireContractAddress();
    const receipt = await tx.run(async ({ account, markSigning }) => {
      const { request } = await simulateContract(wagmiConfig, {
        address: contract,
        abi: pharmaTrackerAbi,
        functionName: "transferAdmin",
        args: [getAddress(value)],
        account,
      });
      markSigning();
      return writeContract(wagmiConfig, request);
    });
    if (receipt) setInput("");
  }

  return (
    <div className="max-w-2xl space-y-6">
      <SectionTitle title="Admin role">
        Transfer takes two steps: you nominate a wallet, then that wallet accepts. Until it accepts, you remain admin.
      </SectionTitle>
      <Card className="divide-y divide-line">
        <div className="p-5">
          <p className="text-xs font-semibold tracking-wide text-subtle uppercase">Current admin</p>
          <p className="mt-1 font-mono text-sm break-all text-ink">{role.adminAddress ?? "…"}</p>
        </div>
        <div className="p-5">
          <p className="text-xs font-semibold tracking-wide text-subtle uppercase">Pending nominee</p>
          <p className="mt-1 font-mono text-sm break-all text-ink">{role.pendingAdmin ?? "None"}</p>
          {role.pendingAdmin && (
            <p className="mt-2 text-xs text-muted">The nominee must connect and open /admin to accept.</p>
          )}
        </div>
      </Card>
      <Card className="p-5 sm:p-6">
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
          <Field
            label="Nominate a new admin"
            htmlFor="at-address"
            error={error}
            hint="Nominating again replaces the current nominee."
          >
            <Input
              id="at-address"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="0x…"
              className="font-mono"
              autoComplete="off"
              spellCheck={false}
            />
          </Field>
          <Button type="submit" loading={tx.busy}>
            Nominate
          </Button>
        </form>
        <TxStatus state={tx.state} successText="Nominee set. They must now accept the role." />
      </Card>
      <Alert tone="warn">
        Once the nominee accepts, this wallet loses all admin rights immediately.
      </Alert>
    </div>
  );
}

/** Shown to the nominated wallet on the admin page. */
export function AcceptAdminCard() {
  const tx = useTx();

  async function accept() {
    const contract = requireContractAddress();
    await tx.run(async ({ account, markSigning }) => {
      const { request } = await simulateContract(wagmiConfig, {
        address: contract,
        abi: pharmaTrackerAbi,
        functionName: "acceptAdmin",
        account,
      });
      markSigning();
      return writeContract(wagmiConfig, request);
    });
  }

  return (
    <Card className="border-brand-200 bg-brand-50 p-6">
      <h2 className="text-lg font-bold text-ink">You have been nominated as admin</h2>
      <p className="mt-1 text-sm text-muted">
        Accepting makes this wallet the Celestra admin and removes the current admin&apos;s rights.
      </p>
      <Button className="mt-4" onClick={accept} loading={tx.busy}>
        Accept admin role
      </Button>
      <TxStatus state={tx.state} successText="You are now the admin." />
    </Card>
  );
}
