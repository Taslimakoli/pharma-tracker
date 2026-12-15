import type { Metadata } from "next";
import { ProductBrowser } from "@/components/ProductBrowser";
import { PageHeader, Container } from "@/components/ui";
import { CATEGORY_LIST, PRODUCTS, type Category } from "@/lib/catalog";

export const metadata: Metadata = { title: "Products" };

export default async function ProductsPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const { category } = await searchParams;
  const initial = CATEGORY_LIST.find((c) => c === category) ?? null;
  return (
    <>
      <PageHeader eyebrow="Catalog" title="Our medicines">
        {PRODUCTS.length} essential medicines across {CATEGORY_LIST.length} therapeutic areas. Every pack is
        individually verifiable.
      </PageHeader>
      <Container className="py-10">
        <ProductBrowser initialCategory={initial as Category | null} />
      </Container>
    </>
  );
}
