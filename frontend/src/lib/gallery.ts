import { stripUnitsLabel, unitsLabel, type Product } from "./catalog";

export interface GalleryImage {
  src: string;
  alt: string;
  /** Short thumbnail caption, e.g. "Box · 50 Tablets". */
  caption: string;
}

/** Main box, the label pack (printed side of the strip of 10), then the strip front. Safe on server and client. */
export function productGalleryImages(product: Product, stripSrc?: string): GalleryImage[] {
  const what = `${product.brand} (${product.genericName} ${product.strength})`;
  return [
    { src: product.image, alt: `${what} box of ${unitsLabel(product).toLowerCase()}`, caption: `Box · ${unitsLabel(product)}` },
    {
      src: stripSrc ?? product.stripImage,
      alt: `${what} label pack: strip of ${stripUnitsLabel(product).toLowerCase()}`,
      caption: `Label pack · ${stripUnitsLabel(product)}`,
    },
    {
      src: product.stripFrontImage,
      alt: `${what} strip front: ${stripUnitsLabel(product).toLowerCase()} in blister pockets`,
      caption: "Strip front",
    },
  ];
}
