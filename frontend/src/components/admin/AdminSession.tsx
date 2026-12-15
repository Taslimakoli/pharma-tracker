"use client";

import { createContext, useCallback, useContext, useMemo, useRef, type ReactNode } from "react";
import type { Address, Hex } from "viem";
import { useAccount, useSignMessage } from "wagmi";
import { ADMIN_AUTH_HEADERS, ADMIN_AUTH_TTL_MS, adminAuthMessage } from "@/lib/adminAuth";
import { appConfig, requireContractAddress } from "@/lib/config";

interface Session {
  address: Address;
  issuedAt: number;
  signature: Hex;
}

interface AdminSessionValue {
  /** Signs a fresh session message if needed (valid 5 min), so later calls need no prompt. */
  ensureSession: () => Promise<void>;
  /** fetch() with the admin signature headers attached. */
  adminFetch: (url: string, init?: RequestInit) => Promise<Response>;
}

const AdminSessionContext = createContext<AdminSessionValue | null>(null);

/** Holds the admin's signed session in memory only (never in storage). */
export function AdminSessionProvider({ children }: { children: ReactNode }) {
  const { address } = useAccount();
  const { signMessageAsync } = useSignMessage();
  const session = useRef<Session | null>(null);

  const getSession = useCallback(async (): Promise<Session> => {
    if (!address) throw new Error("Connect the admin wallet first.");
    const s = session.current;
    if (s && s.address === address && Date.now() - s.issuedAt < ADMIN_AUTH_TTL_MS - 30_000) return s;
    const issuedAt = Date.now();
    const message = adminAuthMessage({
      address,
      issuedAt,
      chainId: appConfig.chain.id,
      contract: requireContractAddress(),
    });
    const signature = await signMessageAsync({ message });
    session.current = { address, issuedAt, signature };
    return session.current;
  }, [address, signMessageAsync]);

  const value = useMemo<AdminSessionValue>(
    () => ({
      ensureSession: async () => {
        await getSession();
      },
      adminFetch: async (url, init) => {
        const s = await getSession();
        const headers = new Headers(init?.headers);
        headers.set(ADMIN_AUTH_HEADERS.address, s.address);
        headers.set(ADMIN_AUTH_HEADERS.issuedAt, String(s.issuedAt));
        headers.set(ADMIN_AUTH_HEADERS.signature, s.signature);
        return fetch(url, { ...init, headers, cache: "no-store" });
      },
    }),
    [getSession],
  );

  return <AdminSessionContext.Provider value={value}>{children}</AdminSessionContext.Provider>;
}

export function useAdminSession(): AdminSessionValue {
  const ctx = useContext(AdminSessionContext);
  if (!ctx) throw new Error("useAdminSession must be used inside AdminSessionProvider");
  return ctx;
}
