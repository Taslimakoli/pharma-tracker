/**
 * Off-chain product catalog. The on-chain batch stores only the name,
 * manufacturer and keccak256 of the product image; everything else lives here.
 */

export const CATEGORIES = {
  "Pain & Fever": { color: "#C2410C", tint: "#FFF1E9" },
  Gastro: { color: "#946200", tint: "#FFF6DD" },
  Antibiotic: { color: "#1D4ED8", tint: "#EAF0FF" },
  Diabetes: { color: "#7E22CE", tint: "#F5ECFF" },
  Cardio: { color: "#BE123C", tint: "#FFECF0" },
  Allergy: { color: "#A21CAF", tint: "#FCEBFD" },
  Respiratory: { color: "#0E7490", tint: "#E5F6FA" },
  Supplements: { color: "#4D7C0F", tint: "#EFF7E1" },
} as const;

export type Category = keyof typeof CATEGORIES;
export type DosageForm = "tablet" | "capsule";

/** Tablet / capsule shape, as seen in the strip. */
export type PillShape = "round" | "round-small" | "oval" | "caplet" | "square" | "capsule";
/** Printed foil: silver with colour print, or foil printed solid in the pack colour. */
export type StripFoil = "silver" | "colour";
/** Background print design on the foil. */
export type StripPattern = "waves" | "guilloche" | "stripes" | "arcs" | "dots" | "ribbon";
/** Blister film over the pockets (front side). */
export type BlisterFilm = "clear" | "amber" | "blue";

/** How one medicine's strip looks; every product differs from the others. */
export interface StripStyle {
  pill: PillShape;
  /** Tablet colour, or the capsule body colour. */
  pillColor: string;
  /** Capsule cap colour (capsules only). */
  capColor?: string;
  foil: StripFoil;
  pattern: StripPattern;
  film: BlisterFilm;
}

export interface PackColor {
  /** Standard colour name (Material Design palette). */
  name: string;
  hex: string;
}

export interface Product {
  slug: string;
  brand: string;
  genericName: string;
  strength: string;
  form: DosageForm;
  category: Category;
  description: string;
  /** Units in the main box (carton). */
  unitsPerPack: number;
  /** Units in one label pack (blister strip); each strip carries its own Pack ID and secret code. */
  unitsPerStrip: number;
  /** Main box image. Its keccak256 is stored on-chain by listBatch. */
  image: string;
  /** Label pack: printed side of the strip (QR + scratch panel). Not hashed on-chain. */
  stripImage: string;
  /** Front of the strip: blister pockets with the medicine. Not hashed on-chain. */
  stripFrontImage: string;
  /** Unique pack colour: no two products share one. */
  packColor: PackColor;
  /** Strip design: tablet shape and colour, foil, print pattern, blister film. */
  strip: StripStyle;
}

type ProductSeed = Omit<Product, "unitsPerPack" | "unitsPerStrip" | "image" | "stripImage" | "stripFrontImage" | "packColor" | "strip">;

/**
 * Strip look per product, loosely based on how these medicines usually look
 * (e.g. montelukast: beige rounded square in light-protective amber film;
 * glimepiride: green oblong; ferrous sulfate: red-brown coated tablet).
 */
const STRIP_STYLES: Record<string, StripStyle> = {
  "pyrexol-500": { pill: "caplet", pillColor: "#FFFFFF", foil: "colour", pattern: "stripes", film: "clear" },
  "ibrafen-400": { pill: "round", pillColor: "#F3A38B", foil: "silver", pattern: "waves", film: "clear" },
  "omezol-20": { pill: "capsule", pillColor: "#F4EBDA", capColor: "#E39A00", foil: "silver", pattern: "guilloche", film: "clear" },
  "esoprax-40": { pill: "capsule", pillColor: "#F6D3E1", capColor: "#AD1457", foil: "colour", pattern: "arcs", film: "clear" },
  "domperil-10": { pill: "round-small", pillColor: "#FFFFFF", foil: "silver", pattern: "stripes", film: "clear" },
  "amoxicel-500": { pill: "capsule", pillColor: "#FFFFFF", capColor: "#1A237E", foil: "colour", pattern: "waves", film: "clear" },
  "azitra-500": { pill: "oval", pillColor: "#D7E7F4", foil: "silver", pattern: "ribbon", film: "clear" },
  "ciproxa-500": { pill: "caplet", pillColor: "#FFFFFF", foil: "silver", pattern: "arcs", film: "clear" },
  "metrozol-400": { pill: "round", pillColor: "#FFFFFF", foil: "colour", pattern: "dots", film: "clear" },
  "metforal-500": { pill: "oval", pillColor: "#FFFFFF", foil: "silver", pattern: "waves", film: "clear" },
  "glimecel-2": { pill: "caplet", pillColor: "#8CC56B", foil: "silver", pattern: "guilloche", film: "clear" },
  "amlovas-5": { pill: "round-small", pillColor: "#FFFFFF", foil: "colour", pattern: "stripes", film: "clear" },
  "losacel-50": { pill: "oval", pillColor: "#E3F0DC", foil: "silver", pattern: "ribbon", film: "clear" },
  "atorvel-10": { pill: "oval", pillColor: "#FFFFFF", foil: "colour", pattern: "waves", film: "clear" },
  "cetrizel-10": { pill: "round-small", pillColor: "#FFFFFF", foil: "silver", pattern: "dots", film: "clear" },
  "lorahist-10": { pill: "round", pillColor: "#FFFFFF", foil: "silver", pattern: "arcs", film: "blue" },
  "montelar-10": { pill: "square", pillColor: "#E5CFA0", foil: "colour", pattern: "guilloche", film: "amber" },
  "salbuvent-4": { pill: "round-small", pillColor: "#FFFFFF", foil: "silver", pattern: "ribbon", film: "clear" },
  "ferocel-200": { pill: "round", pillColor: "#9A3A2C", foil: "colour", pattern: "dots", film: "clear" },
  "calcivit-d": { pill: "caplet", pillColor: "#FBFAF6", foil: "silver", pattern: "waves", film: "clear" },
};

/** One distinct, standard colour per product, used on its pack artwork. */
const PACK_COLORS: Record<string, PackColor> = {
  "pyrexol-500": { name: "Red", hex: "#C62828" },
  "ibrafen-400": { name: "Orange", hex: "#EF6C00" },
  "omezol-20": { name: "Amber", hex: "#FFB300" },
  "esoprax-40": { name: "Raspberry", hex: "#AD1457" },
  "domperil-10": { name: "Olive", hex: "#827717" },
  "amoxicel-500": { name: "Navy", hex: "#1A237E" },
  "azitra-500": { name: "Teal", hex: "#00796B" },
  "ciproxa-500": { name: "Charcoal", hex: "#37474F" },
  "metrozol-400": { name: "Brown", hex: "#6D4C41" },
  "metforal-500": { name: "Blue", hex: "#1565C0" },
  "glimecel-2": { name: "Lime", hex: "#7CB342" },
  "amlovas-5": { name: "Burgundy", hex: "#7B1E3A" },
  "losacel-50": { name: "Deep Purple", hex: "#5E35B1" },
  "atorvel-10": { name: "Green", hex: "#2E7D32" },
  "cetrizel-10": { name: "Pink", hex: "#EC407A" },
  "lorahist-10": { name: "Sky Blue", hex: "#039BE5" },
  "montelar-10": { name: "Purple", hex: "#8E24AA" },
  "salbuvent-4": { name: "Cyan", hex: "#00ACC1" },
  "ferocel-200": { name: "Blue Grey", hex: "#78909C" },
  "calcivit-d": { name: "Lavender", hex: "#9575CD" },
};

const seeds: ProductSeed[] = [
  {
    slug: "pyrexol-500",
    brand: "Pyrexol 500",
    genericName: "Paracetamol",
    strength: "500 mg",
    form: "tablet",
    category: "Pain & Fever",
    description: "Analgesic and antipyretic for the relief of mild to moderate pain and fever.",
  },
  {
    slug: "ibrafen-400",
    brand: "Ibrafen 400",
    genericName: "Ibuprofen",
    strength: "400 mg",
    form: "tablet",
    category: "Pain & Fever",
    description: "Non-steroidal anti-inflammatory for pain, inflammation and fever.",
  },
  {
    slug: "omezol-20",
    brand: "Omezol 20",
    genericName: "Omeprazole",
    strength: "20 mg",
    form: "capsule",
    category: "Gastro",
    description: "Proton pump inhibitor that reduces stomach acid in reflux and ulcer conditions.",
  },
  {
    slug: "esoprax-40",
    brand: "Esoprax 40",
    genericName: "Esomeprazole",
    strength: "40 mg",
    form: "capsule",
    category: "Gastro",
    description: "Proton pump inhibitor for gastro-oesophageal reflux disease and acid-related disorders.",
  },
  {
    slug: "domperil-10",
    brand: "Domperil 10",
    genericName: "Domperidone",
    strength: "10 mg",
    form: "tablet",
    category: "Gastro",
    description: "Dopamine antagonist used for the short-term relief of nausea and vomiting.",
  },
  {
    slug: "amoxicel-500",
    brand: "Amoxicel 500",
    genericName: "Amoxicillin",
    strength: "500 mg",
    form: "capsule",
    category: "Antibiotic",
    description: "Broad-spectrum penicillin antibiotic for susceptible bacterial infections.",
  },
  {
    slug: "azitra-500",
    brand: "Azitra 500",
    genericName: "Azithromycin",
    strength: "500 mg",
    form: "tablet",
    category: "Antibiotic",
    description: "Macrolide antibiotic for respiratory, skin and other susceptible infections.",
  },
  {
    slug: "ciproxa-500",
    brand: "Ciproxa 500",
    genericName: "Ciprofloxacin",
    strength: "500 mg",
    form: "tablet",
    category: "Antibiotic",
    description: "Fluoroquinolone antibiotic for urinary tract and other susceptible infections.",
  },
  {
    slug: "metrozol-400",
    brand: "Metrozol 400",
    genericName: "Metronidazole",
    strength: "400 mg",
    form: "tablet",
    category: "Antibiotic",
    description: "Antibacterial and antiprotozoal for anaerobic and parasitic infections.",
  },
  {
    slug: "metforal-500",
    brand: "Metforal 500",
    genericName: "Metformin",
    strength: "500 mg",
    form: "tablet",
    category: "Diabetes",
    description: "Biguanide that improves blood glucose control in type 2 diabetes.",
  },
  {
    slug: "glimecel-2",
    brand: "Glimecel 2",
    genericName: "Glimepiride",
    strength: "2 mg",
    form: "tablet",
    category: "Diabetes",
    description: "Sulfonylurea that helps the pancreas release insulin in type 2 diabetes.",
  },
  {
    slug: "amlovas-5",
    brand: "Amlovas 5",
    genericName: "Amlodipine",
    strength: "5 mg",
    form: "tablet",
    category: "Cardio",
    description: "Calcium channel blocker for high blood pressure and angina.",
  },
  {
    slug: "losacel-50",
    brand: "Losacel 50",
    genericName: "Losartan",
    strength: "50 mg",
    form: "tablet",
    category: "Cardio",
    description: "Angiotensin II receptor blocker for hypertension and kidney protection.",
  },
  {
    slug: "atorvel-10",
    brand: "Atorvel 10",
    genericName: "Atorvastatin",
    strength: "10 mg",
    form: "tablet",
    category: "Cardio",
    description: "Statin that lowers LDL cholesterol and cardiovascular risk.",
  },
  {
    slug: "cetrizel-10",
    brand: "Cetrizel 10",
    genericName: "Cetirizine",
    strength: "10 mg",
    form: "tablet",
    category: "Allergy",
    description: "Non-drowsy antihistamine for hay fever, hives and allergic rhinitis.",
  },
  {
    slug: "lorahist-10",
    brand: "Lorahist 10",
    genericName: "Loratadine",
    strength: "10 mg",
    form: "tablet",
    category: "Allergy",
    description: "Long-acting antihistamine for seasonal and perennial allergy symptoms.",
  },
  {
    slug: "montelar-10",
    brand: "Montelar 10",
    genericName: "Montelukast",
    strength: "10 mg",
    form: "tablet",
    category: "Respiratory",
    description: "Leukotriene receptor antagonist for asthma prevention and allergic rhinitis.",
  },
  {
    slug: "salbuvent-4",
    brand: "Salbuvent 4",
    genericName: "Salbutamol",
    strength: "4 mg",
    form: "tablet",
    category: "Respiratory",
    description: "Bronchodilator that relaxes airway muscles in asthma and bronchospasm.",
  },
  {
    slug: "ferocel-200",
    brand: "Ferocel 200",
    genericName: "Ferrous Sulfate",
    strength: "200 mg",
    form: "tablet",
    category: "Supplements",
    description: "Iron supplement for the prevention and treatment of iron-deficiency anaemia.",
  },
  {
    slug: "calcivit-d",
    brand: "Calcivit-D",
    genericName: "Calcium + Vitamin D3",
    strength: "500 mg + 200 IU",
    form: "tablet",
    category: "Supplements",
    description: "Calcium with vitamin D3 to support bone health and calcium absorption.",
  },
];

export const PRODUCTS: readonly Product[] = seeds.map((s) => {
  const packColor = PACK_COLORS[s.slug];
  if (!packColor) throw new Error(`No pack colour for ${s.slug}`);
  const strip = STRIP_STYLES[s.slug];
  if (!strip) throw new Error(`No strip style for ${s.slug}`);
  if ((s.form === "capsule") !== (strip.pill === "capsule")) throw new Error(`Strip pill shape does not match the form of ${s.slug}`);
  return {
    ...s,
    unitsPerPack: 50,
    unitsPerStrip: 10,
    image: `/packs/${s.slug}.svg`,
    stripImage: `/packs/${s.slug}-strip.svg`,
    stripFrontImage: `/packs/${s.slug}-strip-front.svg`,
    packColor,
    strip,
  };
});

if (new Set(PRODUCTS.map((p) => p.packColor.hex.toLowerCase())).size !== PRODUCTS.length) {
  throw new Error("Every product must have a unique pack colour.");
}

export function getProduct(slug: string): Product | undefined {
  return PRODUCTS.find((p) => p.slug === slug);
}

/** Finds a product by the name stored on-chain (fallback when the backend has no slug). */
export function getProductByName(name: string): Product | undefined {
  const n = name.trim().toLowerCase();
  return PRODUCTS.find((p) => p.brand.toLowerCase() === n);
}

/** "50 Tablets": the main box. */
export function unitsLabel(p: Pick<Product, "unitsPerPack" | "form">): string {
  return `${p.unitsPerPack} ${p.form === "capsule" ? "Capsules" : "Tablets"}`;
}

/** "10 Tablets": one label pack (strip). */
export function stripUnitsLabel(p: Pick<Product, "unitsPerStrip" | "form">): string {
  return `${p.unitsPerStrip} ${p.form === "capsule" ? "Capsules" : "Tablets"}`;
}

export function categoryStyle(c: Category): { color: string; tint: string } {
  return CATEGORIES[c];
}

export const CATEGORY_LIST = Object.keys(CATEGORIES) as Category[];
