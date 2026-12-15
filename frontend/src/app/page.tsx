import Link from "next/link";
import { TrustReasons } from "@/components/HowItWorks";
import { CategoryPill, ProductCard } from "@/components/Product";
import { Container } from "@/components/ui";
import { CATEGORY_LIST, PRODUCTS, getProduct } from "@/lib/catalog";
import { COMPANY } from "@/lib/config";
import { HERO_SIZE } from "@/lib/packArt";

const FEATURED = ["pyrexol-500", "amoxicel-500", "metforal-500", "atorvel-10"];

/** Key points shown under the hero heading. */
const HIGHLIGHTS = [
  {
    title: "A unique code on every strip",
    body: "Each strip of 10 carries its own QR code and a scratch-off secret code.",
    icon: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM14 18h2",
  },
  {
    title: "Tamper-proof registry",
    body: "Batch fingerprints live on a public blockchain. No one can add or change codes later.",
    icon: "M12 3l7 3v6c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V6zM9 12l2 2 4-4",
  },
  {
    title: "Recall & expiry alerts",
    body: "See instantly if a batch was recalled, has expired, or was already checked.",
    icon: "M12 4l9 16H3zM12 10v4M12 17h.01",
  },
  {
    title: "Tracked to the pharmacy",
    body: "Every batch is assigned to licensed pharmacies, and returns are recorded on-chain.",
    icon: "M3 10l9-6 9 6v10H3zM9 20v-6h6v6",
  },
];

export default function HomePage() {
  const featured = FEATURED.map((s) => getProduct(s)).filter((p) => p !== undefined);

  return (
    <>
      <section className="relative overflow-hidden border-b border-line bg-gradient-to-b from-brand-50 to-white">
        <Container className="grid items-center gap-10 py-14 sm:py-20 lg:grid-cols-[1.05fr_1fr]">
          <div>
            <p className="text-xs font-semibold tracking-[0.16em] text-brand-700 uppercase">{COMPANY.name}</p>
            <h1 className="mt-4 text-4xl leading-[1.08] font-extrabold tracking-tight text-ink sm:text-5xl lg:text-6xl">
              Trusted care,
              <br />
              <span className="text-brand-700">verified on-chain.</span>
            </h1>
            <p className="mt-5 max-w-xl text-lg leading-relaxed text-muted">
              Essential medicines made to exacting standards. Every strip carries its own secret code, so you can
              confirm it is genuine in seconds, with no app and no wallet.
            </p>

            <ul className="mt-7 grid max-w-2xl gap-x-6 gap-y-4 sm:grid-cols-2">
              {HIGHLIGHTS.map((h) => (
                <li key={h.title} className="flex gap-3">
                  <span
                    className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white text-brand-700 shadow-sm ring-1 ring-brand-100"
                    aria-hidden="true"
                  >
                    <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round">
                      <path d={h.icon} />
                    </svg>
                  </span>
                  <span>
                    <span className="block text-sm font-bold text-ink">{h.title}</span>
                    <span className="mt-0.5 block text-sm leading-snug text-muted">{h.body}</span>
                  </span>
                </li>
              ))}
            </ul>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/verify"
                className="inline-flex h-12 items-center justify-center rounded-lg bg-brand-700 px-6 font-semibold text-white hover:bg-brand-800"
              >
                Verify a pack
              </Link>
              <Link
                href="/products"
                className="inline-flex h-12 items-center justify-center rounded-lg border border-line bg-white px-6 font-semibold text-ink hover:border-brand-200 hover:bg-brand-50"
              >
                Browse products
              </Link>
            </div>
            <p className="mt-4 text-sm text-subtle">Free to check · About ten seconds · Works on any phone</p>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            {/* eslint-disable-next-line @next/next/no-img-element -- generated SVG illustration */}
            <img
              src="/hero/celestra-packs.svg"
              alt="Two Celestra medicine boxes, one open, with a blister strip of tablets lying on top"
              width={HERO_SIZE.width}
              height={HERO_SIZE.height}
              className="h-auto w-full select-none"
            />
            <div className="absolute right-2 bottom-4 flex items-center gap-3 rounded-2xl border border-green-200 bg-white/95 px-4 py-3 shadow-lg sm:right-4">
              <span className="flex size-9 items-center justify-center rounded-full bg-ok-bg text-ok" aria-hidden="true">
                <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <path d="M5 12.5l4.5 4.5L19 7.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </span>
              <span>
                <span className="block text-sm font-bold text-ink">Authentic pack</span>
                <span className="block font-mono text-xs text-muted">CL-0003-017 · first check</span>
              </span>
            </div>
          </div>
        </Container>
      </section>

      <section className="bg-canvas py-16 sm:py-20">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="text-xs font-semibold tracking-[0.14em] text-brand-700 uppercase">Our medicines</p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-ink sm:text-3xl">Featured products</h2>
            </div>
            <Link href="/products" className="text-sm font-semibold text-brand-700 hover:text-brand-900">
              View all {PRODUCTS.length} products →
            </Link>
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            {CATEGORY_LIST.map((c) => (
              <Link key={c} href={`/products?category=${encodeURIComponent(c)}`} className="transition hover:opacity-80">
                <CategoryPill category={c} size="md" />
              </Link>
            ))}
          </div>
          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {featured.map((p) => (
              <ProductCard key={p.slug} product={p} />
            ))}
          </div>
        </Container>
      </section>

      <Container className="pt-16 sm:pt-20">
        <div className="flex flex-col items-start justify-between gap-6 rounded-3xl bg-brand-700 px-6 py-10 text-white sm:flex-row sm:items-center sm:px-10">
          <div>
            <h2 className="text-2xl font-bold tracking-tight">Holding a Celestra pack?</h2>
            <p className="mt-2 max-w-xl text-brand-100">
              Scratch the silver panel on the strip, then check the code. It takes about ten seconds.
            </p>
          </div>
          <Link
            href="/verify"
            className="inline-flex h-12 shrink-0 items-center justify-center rounded-lg bg-white px-6 font-semibold text-brand-800 hover:bg-brand-50"
          >
            Verify now
          </Link>
        </div>
      </Container>


      <Container className="pt-16 sm:pt-20">
        <TrustReasons />
      </Container>
    </>
  );
}
