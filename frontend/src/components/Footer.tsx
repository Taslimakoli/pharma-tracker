import Link from "next/link";
import { COMPANY } from "@/lib/config";
import { Logo } from "./Logo";
import { Container } from "./ui";

export function Footer() {
  return (
    <footer className="no-print mt-20 bg-brand-900 text-brand-100">
      <Container className="grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <Logo inverted />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-brand-100/80">
            {COMPANY.tagline}. Every Celestra pack carries a unique scratch-off code you can check against our public
            blockchain registry in seconds.
          </p>
        </div>
        <div>
          <h2 className="text-xs font-semibold tracking-[0.14em] text-white uppercase">Explore</h2>
          <ul className="mt-4 space-y-2 text-sm">
            <li><Link className="hover:text-white" href="/products">Products</Link></li>
            <li><Link className="hover:text-white" href="/verify">Verify a pack</Link></li>
            <li><Link className="hover:text-white" href="/verify#how-verification-works">How verification works</Link></li>
          </ul>
        </div>
        <div>
          <h2 className="text-xs font-semibold tracking-[0.14em] text-white uppercase">Contact</h2>
          <address className="mt-4 space-y-2 text-sm not-italic">
            <p>{COMPANY.name}</p>
            <p>{COMPANY.address}</p>
            <p><a className="hover:text-white" href={`mailto:${COMPANY.email}`}>{COMPANY.email}</a></p>
            <p>{COMPANY.phone}</p>
          </address>
        </div>
      </Container>
      <div className="border-t border-white/10">
        <Container className="py-5 text-center text-sm text-brand-100/80">
          <p>
            © {new Date().getFullYear()} {COMPANY.name} Every pack verified, every patient protected.
          </p>
        </Container>
      </div>
    </footer>
  );
}
