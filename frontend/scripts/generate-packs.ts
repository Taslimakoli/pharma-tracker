/**
 * Generates the pack pictures for every catalog entry:
 *
 *   public/packs/{slug}.svg        main box (50 units)
 *   public/packs/{slug}-strip.svg  label pack: printed side of the strip of 10 (sample label)
 *   public/packs/{slug}-strip-front.svg  front of the strip: pockets with the medicine
 *   public/hero/celestra-packs.svg       home page picture: boxes + strip in 3D
 *
 *   npm run generate:packs
 *
 * The artwork itself lives in src/lib/packArt.ts, which the admin label sheet
 * also uses to print one strip label per pack.
 *
 * IMPORTANT: listBatch stores keccak256 of the exact box file bytes on-chain.
 * Regenerating or editing a box file changes its hash, so batches already
 * listed for that product will show "Image could not be verified". Only
 * regenerate before listing. Strip pictures are not hashed.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { PRODUCTS, getProduct } from "../src/lib/catalog";
import { boxSvg, heroSceneSvg, stripFrontSvg, stripSvg } from "../src/lib/packArt";

const outDir = path.join(process.cwd(), "public", "packs");
mkdirSync(outDir, { recursive: true });
for (const p of PRODUCTS) {
  writeFileSync(path.join(outDir, `${p.slug}.svg`), boxSvg(p), { encoding: "utf8" });
  writeFileSync(path.join(outDir, `${p.slug}-strip.svg`), stripSvg(p), { encoding: "utf8" });
  writeFileSync(path.join(outDir, `${p.slug}-strip-front.svg`), stripFrontSvg(p), { encoding: "utf8" });
}
console.log(`Wrote ${PRODUCTS.length * 3} images (box, strip printed side, strip front) to ${outDir}`);

const heroProduct = getProduct("azitra-500");
if (!heroProduct) throw new Error("Hero product missing from the catalog");
const heroDir = path.join(process.cwd(), "public", "hero");
mkdirSync(heroDir, { recursive: true });
writeFileSync(path.join(heroDir, "celestra-packs.svg"), heroSceneSvg(heroProduct), { encoding: "utf8" });
console.log(`Wrote the home page picture to ${heroDir}`);
