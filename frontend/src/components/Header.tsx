"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { useRole } from "@/hooks/useRole";
import { ConnectButton } from "./ConnectButton";
import { Logo } from "./Logo";
import { Container, cx } from "./ui";

export function Header() {
  const pathname = usePathname();
  const { isAdmin, isPharmacy } = useRole();
  const [menuOpen, setMenuOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => setMounted(true), []);
  useEffect(() => setMenuOpen(false), [pathname]);

  // Admin and Pharmacy are always listed; the pages themselves check the wallet on-chain.
  // A green dot marks the portal the connected wallet can use.
  const links = [
    { href: "/products", label: "Products", access: false },
    { href: "/verify", label: "Verify", access: false },
    { href: "/admin", label: "Admin", access: mounted && isAdmin },
    { href: "/pharmacy", label: "Pharmacy", access: mounted && isPharmacy },
  ];

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  return (
    <header className="no-print sticky top-0 z-40 border-b border-line bg-white/90 backdrop-blur">
      {/* Full-width bar: brand at the far left, menu and wallet at the far right. */}
      <div className="flex h-16 w-full items-center justify-between gap-4 px-4 sm:px-6 lg:px-12 xl:px-16 2xl:px-24">
        <Link href="/" aria-label="Celestra Pharmaceuticals home" className="shrink-0">
          <Logo />
        </Link>

        <div className="hidden items-center gap-3 md:flex">
          <nav aria-label="Main" className="flex items-center gap-1">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={cx(
                  "inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold transition-colors",
                  isActive(l.href)
                    ? "bg-brand-100 text-brand-900"
                    : "text-muted hover:bg-brand-50 hover:text-brand-800",
                )}
              >
                {l.label}
                {l.access && <AccessDot />}
              </Link>
            ))}
          </nav>
          <span className="h-6 w-px bg-line" aria-hidden="true" />
          <ConnectButton />
        </div>

        <button
          className="inline-flex size-10 items-center justify-center rounded-lg text-ink hover:bg-brand-50 md:hidden"
          aria-label={menuOpen ? "Close menu" : "Open menu"}
          aria-expanded={menuOpen}
          aria-controls="mobile-menu"
          onClick={() => setMenuOpen((o) => !o)}
        >
          <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
            {menuOpen ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {menuOpen && (
        <div id="mobile-menu" className="border-t border-line bg-white md:hidden">
          <Container className="flex flex-col gap-1 py-3">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                aria-current={isActive(l.href) ? "page" : undefined}
                className={cx(
                  "inline-flex items-center gap-2 rounded-lg px-3 py-3 text-base font-semibold transition-colors",
                  isActive(l.href) ? "bg-brand-100 text-brand-900" : "text-ink hover:bg-brand-50 hover:text-brand-800",
                )}
              >
                {l.label}
                {l.access && <AccessDot />}
              </Link>
            ))}
            <div className="mt-2">
              <ConnectButton full />
            </div>
          </Container>
        </div>
      )}
    </header>
  );
}

function AccessDot() {
  return (
    <span className="size-2 rounded-full bg-ok" title="Your wallet has access" aria-label="(your wallet has access)" />
  );
}
