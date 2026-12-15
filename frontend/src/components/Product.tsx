import Link from "next/link";
import { CATEGORIES, unitsLabel, type Category, type Product } from "@/lib/catalog";
import { cx } from "./ui";

export function PackImage({
  product,
  src,
  className,
  priority = false,
}: {
  product: Pick<Product, "brand" | "genericName" | "strength">;
  src: string;
  className?: string;
  priority?: boolean;
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static SVG whose exact bytes are hashed on-chain
    <img
      src={src}
      alt={`${product.brand} pack (${product.genericName} ${product.strength})`}
      width={500}
      height={345}
      loading={priority ? "eager" : "lazy"}
      className={cx("h-auto w-full select-none", className)}
    />
  );
}

export function CategoryPill({ category, size = "sm" }: { category: Category; size?: "sm" | "md" }) {
  const { color, tint } = CATEGORIES[category];
  return (
    <span
      className={cx(
        "inline-flex items-center gap-1.5 rounded-full font-semibold",
        size === "sm" ? "px-2.5 py-0.5 text-xs" : "px-3 py-1 text-sm",
      )}
      style={{ backgroundColor: tint, color }}
    >
      <span className="size-1.5 rounded-full" style={{ backgroundColor: color }} aria-hidden="true" />
      {category}
    </span>
  );
}

export function ProductCard({ product }: { product: Product }) {
  const color = product.packColor.hex;
  return (
    <Link
      href={`/products/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-2xl border border-line bg-white transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-[0_12px_32px_-16px_rgba(11,92,99,0.35)]"
    >
      <div className="relative bg-canvas px-4 pt-4">
        <span className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: color }} aria-hidden="true" />
        <PackImage product={product} src={product.image} />
      </div>
      <div className="flex flex-1 flex-col p-5">
        <div>
          <CategoryPill category={product.category} />
        </div>
        <h3 className="mt-3 text-lg font-bold tracking-tight text-ink group-hover:text-brand-700">{product.brand}</h3>
        <p className="text-sm text-muted">
          {product.genericName} · {product.strength}
        </p>
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-muted">{product.description}</p>
        <p className="mt-auto pt-4 text-xs font-semibold tracking-wide text-subtle uppercase">
          {unitsLabel(product)} · {product.form}
        </p>
      </div>
    </Link>
  );
}
