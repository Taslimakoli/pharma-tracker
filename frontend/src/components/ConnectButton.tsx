"use client";

import { useEffect, useRef, useState } from "react";
import { useAccount, useConnect, useDisconnect, useSwitchChain } from "wagmi";
import { appConfig } from "@/lib/config";
import { shortAddress } from "@/lib/format";
import { Button } from "./ui";

export function ConnectButton({ full = false }: { full?: boolean }) {
  const { address, chainId, isConnected } = useAccount();
  const { connect, connectors, isPending, error } = useConnect();
  const { disconnect } = useDisconnect();
  const { switchChain, isPending: switching } = useSwitchChain();
  const [open, setOpen] = useState(false);
  const [mounted, setMounted] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => setMounted(true), []);
  useEffect(() => {
    if (!open) return;
    const onClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [open]);

  const width = full ? "w-full" : "";

  if (!mounted) {
    return (
      <Button variant="secondary" className={width} disabled>
        Connect wallet
      </Button>
    );
  }

  if (!isConnected || !address) {
    const connector = connectors[0];
    const hasWallet = typeof window !== "undefined" && "ethereum" in window;
    return (
      <div className={width}>
        <Button
          variant="secondary"
          className={width}
          loading={isPending}
          onClick={() => connector && connect({ connector, chainId: appConfig.chain.id })}
          disabled={!hasWallet}
          title={hasWallet ? undefined : "Install a browser wallet such as MetaMask"}
        >
          {hasWallet ? "Connect wallet" : "No wallet found"}
        </Button>
        {error && <p className="mt-1 text-xs text-bad">{error.message.split("\n")[0]}</p>}
      </div>
    );
  }

  if (chainId !== appConfig.chain.id) {
    return (
      <Button
        variant="danger"
        className={width}
        loading={switching}
        onClick={() => switchChain({ chainId: appConfig.chain.id })}
      >
        Switch to {appConfig.chain.name}
      </Button>
    );
  }

  return (
    <div className={`relative ${width}`} ref={menuRef}>
      <Button
        variant="secondary"
        className={width}
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
      >
        <span className="size-2 rounded-full bg-ok" aria-hidden="true" />
        <span className="font-mono">{shortAddress(address)}</span>
      </Button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-56 rounded-xl border border-line bg-white p-2 shadow-lg">
          <p className="px-2 py-1.5 text-xs text-subtle">Connected to {appConfig.chain.name}</p>
          <p className="px-2 pb-2 font-mono text-xs break-all text-ink">{address}</p>
          <button
            role="menuitem"
            className="w-full rounded-lg px-2 py-2 text-left text-sm font-semibold text-bad hover:bg-bad-bg"
            onClick={() => {
              disconnect();
              setOpen(false);
            }}
          >
            Disconnect
          </button>
        </div>
      )}
    </div>
  );
}
