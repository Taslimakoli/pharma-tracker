"use client";

import { useMemo, useState } from "react";
import { CATEGORIES, CATEGORY_LIST, PRODUCTS, type Category } from "@/lib/catalog";
import { ProductCard } from "./Product";
import { EmptyState, Input, cx } from "./ui";

export function ProductBrowser({ initialCategory }: { initialCategory: Category | null }) {
  const [category, setCategory] = useState<Category | null>(initialCategory);
  const [query, setQuery] = useState("");

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PRODUCTS.filter(
      (p) =>
        (!category || p.category === category) &&
        (!q || `${p.brand} ${p.genericName} ${p.strength}`.toLowerCase().includes(q)),
    );
  }, [category, query]);

  return (
    <div>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by category">
          <FilterChip active={!category} onClick={() => setCategory(null)}>
            All
          </FilterChip>
          {CATEGORY_LIST.map((c) => (
            <FilterChip key={c} active={category === c} color={CATEGORIES[c].color} onClick={() => setCategory(c)}>
              {c}
            </FilterChip>
          ))}
        </div>
        <div className="w-full lg:w-72">
          <label htmlFor="product-search" className="sr-only">
            Search products
          </label>
          <Input
            id="product-search"
            type="search"
            placeholder="Search by brand or generic name"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      <p className="mt-6 text-sm text-muted" aria-live="polite">
        Showing {results.length} of {PRODUCTS.length} products
      </p>

      {results.length === 0 ? (
        <div className="mt-4">
          <EmptyState title="No products match">Try another search term or category.</EmptyState>
        </div>
      ) : (
        <div className="mt-4 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {results.map((p) => (
            <ProductCard key={p.slug} product={p} />
          ))}
        </div>
      )}
    </div>
  );
}

function FilterChip({
  active,
  color,
  onClick,
  children,
}: {
  active: boolean;
  color?: string;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cx(
        "inline-flex h-9 items-center gap-2 rounded-full border px-3.5 text-sm font-semibold transition",
        active ? "border-brand-700 bg-brand-700 text-white" : "border-line bg-white text-muted hover:text-ink",
      )}
    >
      {color && (
        <span className="size-2 rounded-full" style={{ backgroundColor: active ? "#fff" : color }} aria-hidden="true" />
      )}
      {children}
    </button>
  );
}
