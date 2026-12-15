import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PackGallery } from "@/components/PackGallery";
import { productGalleryImages } from "@/lib/gallery";
import { CategoryPill, ProductCard } from "@/components/Product";
import { Container } from "@/components/ui";
import { PRODUCTS, getProduct, stripUnitsLabel, unitsLabel } from "@/lib/catalog";
import { COMPANY } from "@/lib/config";

export function generateStaticParams() {
  return PRODUCTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const p = getProduct(slug);
  return { title: p ? `${p.brand} (${p.genericName} ${p.strength})` : "Product not found" };
}

export default async function ProductPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();

  const color = product.packColor.hex;
  const tint = `${color}14`; // ~8% alpha of the pack colour
  const related = PRODUCTS.filter((p) => p.category === product.category && p.slug !== product.slug).slice(0, 3);
  const facts: [string, string][] = [
    ["Generic name", product.genericName],
    ["Strength", product.strength],
    ["Dosage form", product.form === "capsule" ? "Capsule" : "Tablet"],
    ["Box", `${unitsLabel(product)} (${product.unitsPerPack / product.unitsPerStrip} strips)`],
    ["Label pack", `Strip of ${stripUnitsLabel(product)}`],
    ["Category", product.category],
    ["Pack colour", product.packColor.name],
    ["Manufacturer", COMPANY.name],
  ];

  return (
    <>
      <Container className="pt-6">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link href="/products" className="hover:text-ink">
            Products
          </Link>
          <span className="mx-2" aria-hidden="true">/</span>
          <span className="text-ink">{product.brand}</span>
        </nav>
      </Container>

      <Container className="grid gap-10 py-8 lg:grid-cols-2 lg:gap-16">
        <PackGallery
          images={productGalleryImages(product)}
          frameClassName="rounded-3xl"
          frameStyle={{ backgroundColor: tint }}
          priority
        />

        <div>
          <CategoryPill category={product.category} size="md" />
          <h1 className="mt-4 text-4xl font-extrabold tracking-tight text-ink">{product.brand}</h1>
          <p className="mt-1 text-lg text-muted">
            {product.genericName} {product.strength}
          </p>
          <p className="mt-5 text-base leading-relaxed text-ink">{product.description}</p>

          <dl className="mt-8 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-6 text-sm">
            {facts.map(([k, v]) => (
              <div key={k}>
                <dt className="text-subtle">{k}</dt>
                <dd className="mt-0.5 font-semibold text-ink">{v}</dd>
              </div>
            ))}
          </dl>

          <p className="mt-6 flex items-start gap-2 rounded-xl border border-line bg-canvas p-4 text-sm text-muted">
            <span className="rounded border border-ink px-1 text-xs font-extrabold text-ink">Rx</span>
            Prescription-only medicine. Use only as directed by a doctor or pharmacist.
          </p>

          <div className="mt-6 rounded-2xl border p-5" style={{ borderColor: color }}>
            <h2 className="font-bold text-ink">Check that your pack is genuine</h2>
            <p className="mt-1 text-sm text-muted">
              Every strip of {product.unitsPerStrip} carries its own QR code and a secret code under a silver scratch panel. Enter that code on our Verify page.
            </p>
            <Link
              href="/verify"
              className="mt-4 inline-flex h-11 items-center justify-center rounded-lg bg-brand-700 px-5 text-sm font-semibold text-white hover:bg-brand-800"
            >
              Verify a pack
            </Link>
          </div>
        </div>
      </Container>

      {related.length > 0 && (
        <section className="bg-canvas py-14">
          <Container>
            <h2 className="text-xl font-bold tracking-tight text-ink">More in {product.category}</h2>
            <div className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((p) => (
                <ProductCard key={p.slug} product={p} />
              ))}
            </div>
          </Container>
        </section>
      )}
    </>
  );
}
