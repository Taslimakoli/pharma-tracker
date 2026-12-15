"use client";

import { useState, type CSSProperties } from "react";
import type { GalleryImage } from "@/lib/gallery";
import { cx } from "./ui";

/**
 * Product photo gallery: one large image with clickable thumbnails below
 * (box and label pack shown side by side as thumbnails).
 */
export function PackGallery({
  images,
  className,
  frameClassName = "bg-canvas",
  frameStyle,
  priority = false,
}: {
  images: GalleryImage[];
  className?: string;
  frameClassName?: string;
  frameStyle?: CSSProperties;
  priority?: boolean;
}) {
  const [active, setActive] = useState(0);
  const current = images[active] ?? images[0];
  if (!current) return null;

  return (
    <div className={className}>
      <div
        className={cx("flex aspect-[500/345] items-center justify-center rounded-2xl p-3 sm:p-5", frameClassName)}
        style={frameStyle}
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- static SVG whose exact bytes are hashed on-chain */}
        <img
          key={current.src}
          src={current.src}
          alt={current.alt}
          loading={priority ? "eager" : "lazy"}
          className="max-h-full w-full object-contain select-none"
        />
      </div>

      <div role="tablist" aria-label="Pack images" className="mt-3 flex gap-3">
        {images.map((img, i) => (
          <button
            key={img.src}
            type="button"
            role="tab"
            aria-selected={i === active}
            aria-label={img.caption}
            onClick={() => setActive(i)}
            className={cx(
              "group flex max-w-28 min-w-0 flex-1 flex-col items-center gap-1 rounded-xl border-2 bg-white p-1.5 transition sm:max-w-32",
              i === active ? "border-brand-700 shadow-sm" : "border-line hover:border-brand-200",
            )}
          >
            <span className="flex aspect-[4/3] w-full items-center justify-center overflow-hidden rounded-lg bg-canvas p-1">
              {/* eslint-disable-next-line @next/next/no-img-element -- thumbnail of the same static SVG */}
              <img src={img.src} alt="" className="max-h-full w-full object-contain" loading="lazy" />
            </span>
            <span
              className={cx(
                "w-full text-center text-[11px] leading-tight font-semibold",
                i === active ? "text-brand-800" : "text-muted group-hover:text-ink",
              )}
            >
              {img.caption}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}
