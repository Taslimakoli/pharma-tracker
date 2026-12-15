/**
 * Pack artwork as SVG strings, shared by the image generator script
 * (scripts/generate-packs.ts) and the printable label sheet in the admin.
 *
 *  - boxSvg:   the main carton (50 units), saved as public/packs/{slug}.svg.
 *              listBatch stores keccak256 of that file on-chain.
 *  - stripSvg: the label pack, the printed foil side of a strip of 10.
 *              Tablet pockets fill the whole strip; the brand design is
 *              printed over them, and over the last column runs, top to
 *              bottom, the small QR to /verify, Pack ID / batch / serial /
 *              dates and the scratch-off code. Without `label` it is the
 *              catalog picture ({slug}-strip.svg); the secret is drawn only
 *              when given.
 *  - stripFrontSvg: the front of the same strip, blister pockets with the
 *              medicine inside ({slug}-strip-front.svg).
 *  Each product has its own strip style (catalog `strip`): tablet shape and
 *  colour, silver or colour foil, print pattern and blister film.
 *
 * Pure string functions: no DOM, no Node APIs, safe on server and client.
 */
import QRCode from "qrcode";
import { type PillShape, type Product, type StripPattern, type StripStyle } from "./catalog";

const FONT = "Inter, 'Segoe UI', Helvetica, Arial, sans-serif";
const MONO = "Consolas, 'Courier New', monospace";
const INK = "#18282C";
const MUTED = "#55666A";
const BRAND_TEAL = "#0B5C63";

/* ---------------------------------------------------------------- colour helpers */

type RGB = [number, number, number];

function hexToRgb(hex: string): RGB {
  const n = parseInt(hex.replace("#", ""), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
function rgbToHex([r, g, b]: RGB): string {
  return `#${[r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("").toUpperCase()}`;
}
export function mix(hex: string, withHex: string, amount: number): string {
  const a = hexToRgb(hex);
  const b = hexToRgb(withHex);
  return rgbToHex([0, 1, 2].map((i) => a[i]! + (b[i]! - a[i]!) * amount) as RGB);
}
function luminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  }) as RGB;
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
/** Darkens a colour until it reaches `ratio` contrast on white (for text on white). */
export function textOnWhite(hex: string, ratio = 4.5): string {
  let c = hex;
  for (let i = 0; i < 20 && contrast(c, "#FFFFFF") < ratio; i++) c = mix(c, "#000000", 0.08);
  return c;
}
/** White or dark ink, whichever reads better on the solid colour. */
export function inkOn(hex: string): string {
  return contrast("#FFFFFF", hex) >= 3 ? "#FFFFFF" : INK;
}

function esc(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

/** "Pyrexol 500" -> "PYREXOL" (the strength is printed separately). */
export function splitBrand(brand: string): string {
  const parts = brand.split(" ");
  const last = parts[parts.length - 1] ?? "";
  return (parts.length > 1 && /^\d+$/.test(last) ? parts.slice(0, -1).join(" ") : brand).toUpperCase();
}

function unitWord(p: Pick<Product, "form">): string {
  return p.form === "capsule" ? "Capsules" : "Tablets";
}

function logo(x: number, y: number, scale = 1): string {
  return `<g transform="translate(${x} ${y}) scale(${scale})">
      <rect width="22" height="22" rx="5.5" fill="${BRAND_TEAL}"/>
      <path d="M15 6.6 A6 6 0 1 0 15 15.4" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M11 8.6 L11.7 10.3 L13.4 11 L11.7 11.7 L11 13.4 L10.3 11.7 L8.6 11 L10.3 10.3 Z" fill="#8FE0D4"/>
      <text x="29" y="10.5" font-family="${FONT}" font-size="10.5" font-weight="800" letter-spacing="2" fill="${BRAND_TEAL}">CELESTRA</text>
      <text x="29" y="20" font-family="${FONT}" font-size="6.6" font-weight="500" letter-spacing="0.6" fill="${MUTED}">Pharmaceuticals Ltd.</text>
    </g>`;
}

/** A QR code as one SVG path, with a white quiet zone, sized `size` at (x, y). */
function qrSvg(text: string, x: number, y: number, size: number): string {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: "M" });
  const quiet = 2;
  const n = modules.size + quiet * 2;
  let d = "";
  for (let r = 0; r < modules.size; r++) {
    for (let c = 0; c < modules.size; c++) {
      if (modules.get(r, c)) d += `M${c + quiet} ${r + quiet}h1v1h-1z`;
    }
  }
  return `<g transform="translate(${x} ${y}) scale(${size / n})">
      <rect width="${n}" height="${n}" fill="#FFFFFF"/>
      <path d="${d}" fill="${INK}" shape-rendering="crispEdges"/>
    </g>`;
}

/* ---------------------------------------------------------------- main box (50 units) */

// Front face in its own coordinates: FW x FH. Projected with a slight upward
// slope to the right; depth vector D points up-left so top and left side show.
const FW = 380;
const FH = 220;
const DEPTH = 70;
const O = { x: 150, y: 140 }; // front top-left corner on screen
const SLOPE = -0.08; // front edge rise per unit x
const D = { x: -70, y: -40 }; // depth offset on screen (front -> back)

const front = `matrix(1 ${SLOPE} 0 1 ${O.x} ${O.y})`;
const side = `matrix(${-D.x / DEPTH} ${-D.y / DEPTH} 0 1 ${O.x + D.x} ${O.y + D.y})`;
const top = `matrix(1 ${SLOPE} ${-D.x / DEPTH} ${-D.y / DEPTH} ${O.x + D.x} ${O.y + D.y})`;

export const BOX_SIZE = { width: 500, height: 345 } as const;

export function boxSvg(p: Product): string {
  const c = p.packColor.hex;
  const light = mix(c, "#FFFFFF", 0.55);
  const pale = mix(c, "#FFFFFF", 0.86);
  const textColor = textOnWhite(c);
  const ink = inkOn(c);
  const name = splitBrand(p.brand);
  const nameSize = name.length > 9 ? 31 : 35;
  const units = unitWord(p);
  const strips = p.unitsPerPack / p.unitsPerStrip;
  const title = `${p.brand} (${p.genericName} ${p.strength}), ${p.unitsPerPack} ${units}, Celestra Pharmaceuticals`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="60 50 500 345" width="500" height="345" role="img" aria-labelledby="t">
  <title id="t">${esc(title)}</title>
  <defs>
    <radialGradient id="shadow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="#0B2B2E" stop-opacity="0.28"/>
      <stop offset="1" stop-color="#0B2B2E" stop-opacity="0"/>
    </radialGradient>
    <linearGradient id="frontShade" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="0"/>
      <stop offset="1" stop-color="#0B2B2E" stop-opacity="0.06"/>
    </linearGradient>
    <clipPath id="frontClip"><rect width="${FW}" height="${FH}"/></clipPath>
    <clipPath id="sideClip"><rect width="${DEPTH}" height="${FH}"/></clipPath>
    <clipPath id="topClip"><rect width="${FW}" height="${DEPTH}"/></clipPath>
  </defs>

  <ellipse cx="318" cy="356" rx="250" ry="20" transform="rotate(-4.6 318 356)" fill="url(#shadow)"/>

  <!-- top panel -->
  <g transform="${top}">
    <g clip-path="url(#topClip)">
      <rect width="${FW}" height="${DEPTH}" fill="${pale}"/>
      <path d="M210 ${DEPTH} C 250 40, 300 60, 330 22 C 350 0, 370 6, ${FW} 0 L ${FW} ${DEPTH} Z" fill="${c}" opacity="0.9"/>
      <path d="M150 ${DEPTH} C 190 48, 230 58, 262 30 C 282 12, 300 8, 320 0 L 250 0 C 220 18, 180 30, 150 ${DEPTH} Z" fill="${light}" opacity="0.55"/>
      <text x="26" y="47" font-family="${FONT}" font-size="15" font-weight="800" letter-spacing="0.6" fill="${INK}">${esc(name)}</text>
      <text x="26" y="60" font-family="${FONT}" font-size="8" font-weight="600" fill="${textColor}">${esc(p.genericName)} ${esc(p.strength)}</text>
    </g>
    <rect width="${FW}" height="${DEPTH}" fill="#FFFFFF" opacity="0.12"/>
    <rect width="${FW}" height="${DEPTH}" fill="none" stroke="#C9D3D5" stroke-width="1"/>
  </g>

  <!-- left side panel -->
  <g transform="${side}">
    <g clip-path="url(#sideClip)">
      <rect width="${DEPTH}" height="${FH}" fill="#FFFFFF"/>
      <path d="M0 150 C 22 138, 44 170, ${DEPTH} 152 L ${DEPTH} ${FH} L 0 ${FH} Z" fill="${c}"/>
      <path d="M0 128 C 24 118, 46 146, ${DEPTH} 132 L ${DEPTH} 152 C 44 170, 22 138, 0 150 Z" fill="${light}" opacity="0.6"/>
      <text transform="translate(44 16) rotate(90)" font-family="${FONT}" font-size="15" font-weight="800" fill="${INK}">${esc(name)}</text>
      <text transform="translate(26 16) rotate(90)" font-family="${FONT}" font-size="8.5" font-weight="600" fill="${textColor}">${esc(p.strength)} · ${p.unitsPerPack} ${units}</text>
    </g>
    <rect width="${DEPTH}" height="${FH}" fill="#0B2B2E" opacity="0.10"/>
    <rect width="${DEPTH}" height="${FH}" fill="none" stroke="#C2CDD0" stroke-width="1"/>
  </g>

  <!-- front panel -->
  <g transform="${front}">
    <g clip-path="url(#frontClip)">
      <rect width="${FW}" height="${FH}" fill="#FFFFFF"/>
      <path d="M0 204 C 60 188, 120 214, 190 199 C 232 191, 254 204, 292 ${FH} L 0 ${FH} Z" fill="${c}" opacity="0.10"/>
      <path d="M196 0 C 236 30, 304 22, 312 72 C 320 112, 252 140, 270 188 C 278 206, 292 ${FH}, 292 ${FH} L ${FW} ${FH} L ${FW} 0 Z" fill="${light}" opacity="0.55"/>
      <path d="M262 0 C 292 34, 352 40, 342 96 C 334 140, 282 160, 296 ${FH} L ${FW} ${FH} L ${FW} 0 Z" fill="${c}"/>
      <path d="M304 132 C 332 120, 360 142, ${FW} 126 L ${FW} ${FH} L 334 ${FH} C 322 192, 292 172, 304 132 Z" fill="#FFFFFF" opacity="0.16"/>
      ${logo(20, 20)}
      <rect x="${FW - 58}" y="18" width="38" height="22" rx="5" fill="#FFFFFF"/>
      <text x="${FW - 39}" y="33.5" text-anchor="middle" font-family="${FONT}" font-size="12.5" font-weight="800" fill="${INK}">Rx</text>
      <text x="22" y="104" font-family="${FONT}" font-size="${nameSize}" font-weight="800" letter-spacing="-0.4" fill="${INK}">${esc(name)}</text>
      <text x="23" y="130" font-family="${FONT}" font-size="20" font-weight="700" fill="${textColor}">${esc(p.strength)}</text>
      <text x="23" y="150" font-family="${FONT}" font-size="12.5" font-weight="500" fill="${MUTED}">${esc(`${p.genericName} ${units}`)}</text>
      <text font-family="${FONT}" font-size="7.6" fill="${MUTED}">
        <tspan x="23" y="182" font-weight="700" fill="${INK}">Each ${p.form} contains:</tspan>
        <tspan x="23" y="192.5">${esc(p.genericName)} ${esc(p.strength)}</tspan>
        <tspan x="23" y="203">Store below 25°C. Keep out of reach of children.</tspan>
      </text>
      <text x="${FW - 22}" y="178" text-anchor="end" font-family="${FONT}" font-size="30" font-weight="800" fill="${ink}">${p.unitsPerPack}</text>
      <text x="${FW - 22}" y="194" text-anchor="end" font-family="${FONT}" font-size="12" font-weight="700" letter-spacing="0.4" fill="${ink}">${units}</text>
      <text x="${FW - 22}" y="208" text-anchor="end" font-family="${FONT}" font-size="8" font-weight="600" fill="${ink}" opacity="0.9">${strips} strips × ${p.unitsPerStrip}</text>
    </g>
    <rect width="${FW}" height="${FH}" fill="url(#frontShade)"/>
    <rect width="${FW}" height="${FH}" fill="none" stroke="#C2CDD0" stroke-width="1"/>
  </g>
</svg>
`;
}

/* ---------------------------------------------------------------- strip of 10 (label pack) */

/** Printed details of one pack. `secret` null draws the scratch panel still covered. */
export interface StripLabel {
  packId: string;
  batchNo: string;
  serialNo: string;
  /** Month/year as printed on strips, e.g. "12/2026" (see stripDate). */
  mfg: string;
  exp: string;
  /** What the QR opens: the public verify URL with the Pack ID. Never the secret. */
  qrText: string;
  /** Formatted secret (XXXX-XXXX-...), or null to show the scratch coating. */
  secret: string | null;
}

/** On-chain seconds -> "MM/YYYY", the way MFG and EXP are printed on strips. */
export function stripDate(seconds: number): string {
  const d = new Date(seconds * 1000);
  return `${String(d.getMonth() + 1).padStart(2, "0")}/${d.getFullYear()}`;
}

export const STRIP_SIZE = { width: 720, height: 330 } as const;

// The whole strip is tablet pockets: 2 rows x 5, no empty end. The last
// column carries the QR / coding / scratch print on top of its pockets.
const SX = 16;
const SY = 16;
const SW = 688;
const SH = 282;
const COLS = 5;
const ROWS = 2;
const CW = SW / COLS;
const CH = SH / ROWS;
const MAIN_W = CW * (COLS - 1); // printed design area
const COL_X = SX + MAIN_W; // QR / scratch column
const HEAVY = "'Arial Black', 'Segoe UI Black', 'Helvetica Neue', Arial, sans-serif";
const PRINT_DARK = "#141414";

/** Small, stable per-product numbers for the printed licence lines (fictional). */
function licenceNumbers(slug: string): { lic: string; dar: string } {
  let h = 2166136261;
  for (const ch of slug) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const n = (shift: number, mod: number) => ((h >>> shift) % mod).toString().padStart(3, "0");
  return { lic: `${n(0, 900)} & ${n(9, 900)}`, dar: `${n(3, 999)}-${n(12, 999)}-${n(18, 999)}` };
}

/** "Pyrexol 500" -> ["Pyrexol", "500"]; "Calcivit-D" -> ["Calcivit", "D"]. */
function brandParts(brand: string): [string, string] {
  const i = Math.max(brand.lastIndexOf(" "), brand.lastIndexOf("-"));
  return i > 0 ? [brand.slice(0, i), brand.slice(i + 1)] : [brand, ""];
}

/** Print ink on a solid colour foil: dark like real strips where it reads, else white. */
function printInk(foil: string): string {
  return contrast(PRINT_DARK, foil) >= 3 ? PRINT_DARK : "#FFFFFF";
}

function cells(): { cx: number; cy: number; i: number }[] {
  const out: { cx: number; cy: number; i: number }[] = [];
  for (let r = 0; r < ROWS; r++)
    for (let c = 0; c < COLS; c++) out.push({ cx: SX + CW * (c + 0.5), cy: SY + CH * (r + 0.5), i: r * COLS + c });
  return out;
}

/** Outline of a tablet, or of its pocket when grown. */
function pillOutline(shape: PillShape, cx: number, cy: number, attrs: string, g = 0): string {
  switch (shape) {
    case "round":
      return `<circle cx="${cx}" cy="${cy}" r="${30 + g}" ${attrs}/>`;
    case "round-small":
      return `<circle cx="${cx}" cy="${cy}" r="${21 + g}" ${attrs}/>`;
    case "oval":
      return `<ellipse cx="${cx}" cy="${cy}" rx="${38 + g}" ry="${25 + g}" ${attrs}/>`;
    case "caplet":
      return `<rect x="${cx - 44 - g}" y="${cy - 17 - g}" width="${88 + 2 * g}" height="${34 + 2 * g}" rx="${17 + g}" ${attrs}/>`;
    case "square":
      return `<rect x="${cx - 27 - g}" y="${cy - 27 - g}" width="${54 + 2 * g}" height="${54 + 2 * g}" rx="${14 + g}" ${attrs}/>`;
    case "capsule":
      return `<rect x="${cx - 18 - g}" y="${cy - 44 - g}" width="${36 + 2 * g}" height="${88 + 2 * g}" rx="${18 + g}" ${attrs}/>`;
  }
}

/** Half width and half height of a tablet shape. */
function pillHalf(shape: PillShape): [number, number] {
  switch (shape) {
    case "round": return [30, 30];
    case "round-small": return [21, 21];
    case "oval": return [38, 25];
    case "caplet": return [44, 17];
    case "square": return [27, 27];
    case "capsule": return [18, 44];
  }
}

/** Light reflection on the top left of a blister bubble. */
function domeGlint(shape: PillShape, cx: number, cy: number): string {
  const [hw, hh] = pillHalf(shape);
  return `<ellipse cx="${cx - hw * 0.45}" cy="${cy - hh * 0.62}" rx="${Math.max(5, hw * 0.38)}" ry="${Math.max(3, hh * 0.16)}" fill="#FFFFFF" opacity="0.6" filter="url(#b1)"/>`;
}

/** Gradient defs for the tablet / capsule colours. */
function pillDefs(s: StripStyle): string {
  const grad = (id: string, col: string) => `<radialGradient id="${id}" cx="0.36" cy="0.3" r="0.85">
      <stop offset="0" stop-color="${mix(col, "#FFFFFF", 0.6)}"/>
      <stop offset="0.62" stop-color="${col}"/>
      <stop offset="1" stop-color="${mix(col, "#000000", 0.16)}"/>
    </radialGradient>`;
  return `${grad("pillFill", s.pillColor)}${s.capColor ? grad("capFill", s.capColor) : ""}`;
}

/** One tablet or capsule, lit from the top left, with its shadow in the pocket. */
function pill(s: StripStyle, cx: number, cy: number, i: number): string {
  const edge = mix(s.pillColor, "#000000", 0.35);
  if (s.pill === "capsule") {
    const tilt = i % 2 ? 3 : -3;
    return `<g transform="rotate(${tilt} ${cx} ${cy})">
      <rect x="${cx - 15}" y="${cy - 39}" width="36" height="88" rx="18" fill="#000000" opacity="0.26" filter="url(#b3)"/>
      <path d="M${cx - 18} ${cy + 3} v-29 a18 18 0 0 1 36 0 v29 z" fill="url(#capFill)"/>
      <path d="M${cx - 17} ${cy + 3} v23 a17 17 0 0 0 34 0 v-23 z" fill="url(#pillFill)"/>
      <path d="M${cx - 18} ${cy + 3} h36" stroke="#000000" stroke-opacity="0.22" stroke-width="1.2"/>
      <rect x="${cx - 18}" y="${cy - 44}" width="36" height="87" rx="18" fill="none" stroke="#000000" stroke-opacity="0.18"/>
      <rect x="${cx - 12}" y="${cy - 37}" width="6" height="68" rx="3" fill="#FFFFFF" opacity="0.5"/>
    </g>`;
  }
  const score =
    s.pill === "round"
      ? `<path d="M${cx - 20} ${cy} h40" stroke="${edge}" stroke-opacity="0.45" stroke-width="1.6" stroke-linecap="round"/>`
      : s.pill === "caplet"
        ? `<path d="M${cx} ${cy - 12} v24" stroke="${edge}" stroke-opacity="0.45" stroke-width="1.6" stroke-linecap="round"/>`
        : "";
  const hl =
    s.pill === "caplet"
      ? `<rect x="${cx - 34}" y="${cy - 12}" width="30" height="6" rx="3" fill="#FFFFFF" opacity="0.7"/>`
      : s.pill === "round-small"
        ? `<ellipse cx="${cx - 7}" cy="${cy - 9}" rx="7" ry="3" fill="#FFFFFF" opacity="0.75"/>`
        : `<ellipse cx="${cx - 10}" cy="${cy - 12}" rx="11" ry="4.5" fill="#FFFFFF" opacity="0.7"/>`;
  return `${pillOutline(s.pill, cx + 3, cy + 5, 'fill="#000000" opacity="0.26" filter="url(#b3)"')}
    ${pillOutline(s.pill, cx, cy, `fill="url(#pillFill)" stroke="${edge}" stroke-opacity="0.5" stroke-width="1"`)}
    ${pillOutline(s.pill, cx, cy, 'fill="none" stroke="#FFFFFF" stroke-opacity="0.7" stroke-width="1.3"', -4)}
    ${score}${hl}`;
}

/** Shared defs: heat-seal texture, blur filters, strip outline. */
function commonDefs(): string {
  return `<pattern id="seal" width="5" height="5" patternUnits="userSpaceOnUse">
      <path d="M0 0 L5 5 M5 0 L0 5" stroke="#000000" stroke-opacity="0.15" stroke-width="0.55"/>
      <path d="M2.5 0 V5" stroke="#FFFFFF" stroke-opacity="0.08" stroke-width="0.5"/>
    </pattern>
    <filter id="b1" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="1.2"/></filter>
    <filter id="b3" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3"/></filter>
    <filter id="b8" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="8"/></filter>
    <clipPath id="body"><rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" rx="12"/></clipPath>`;
}

function shadowAndEdge(edge: string): { shadow: string; edge: string } {
  return {
    shadow: `<rect x="${SX + 8}" y="${SY + 12}" width="${SW - 8}" height="${SH}" rx="14" fill="#0B2B2E" opacity="0.30" filter="url(#b8)"/>`,
    edge: `<rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" rx="12" fill="none" stroke="${edge}" stroke-width="1.2"/>
  <rect x="${SX + 1.5}" y="${SY + 1.5}" width="${SW - 3}" height="${SH - 3}" rx="10.5" fill="none" stroke="#FFFFFF" stroke-opacity="0.3" stroke-width="1"/>`,
  };
}

function perforations(stroke: string): string {
  const d: string[] = [];
  for (let c = 1; c < COLS; c++) d.push(`M${SX + CW * c} ${SY} V${SY + SH}`);
  d.push(`M${SX} ${SY + CH} H${SX + SW}`);
  return `<path d="${d.join(" ")}" stroke="${stroke}" stroke-opacity="0.3" stroke-width="1" stroke-dasharray="2 2.6"/>`;
}

/** The background print design, one of several so strips differ from each other. */
function patternArt(kind: StripPattern, color: string, op: number): string {
  const x0 = SX;
  const x1 = SX + MAIN_W;
  const y0 = SY;
  const y1 = SY + SH;
  const f = (n: number) => n.toFixed(1);
  switch (kind) {
    case "waves": {
      const d: string[] = [];
      for (let k = 0; k < 17; k++) {
        let line = "";
        for (let s = 0; s <= 64; s++) {
          const t = s / 64;
          const y = y0 + 4 + k * 17 + Math.sin(t * Math.PI * 2.1 + k * 0.32) * 24 + Math.sin(t * Math.PI * 6 + k) * 3;
          line += `${s ? "L" : "M"}${f(x0 + MAIN_W * t)} ${f(y)}`;
        }
        d.push(line);
      }
      return `<path d="${d.join(" ")}" fill="none" stroke="${color}" stroke-width="1.15" opacity="${op}"/>`;
    }
    case "guilloche": {
      const cx = x0 + MAIN_W * 0.74;
      const cy = y0 + SH * 0.5;
      const rings: string[] = [];
      for (let k = 0; k < 36; k++)
        rings.push(`<ellipse cx="${cx}" cy="${cy}" rx="160" ry="52" transform="rotate(${k * 5} ${cx} ${cy})"/>`);
      for (let k = 0; k < 24; k++)
        rings.push(`<ellipse cx="${cx}" cy="${cy}" rx="78" ry="26" transform="rotate(${k * 7.5} ${cx} ${cy})"/>`);
      return `<g fill="none" stroke="${color}" stroke-width="0.7" opacity="${op}">${rings.join("")}</g>`;
    }
    case "stripes": {
      const d: string[] = [];
      for (let x = x0 - SH; x < x1 + 10; x += 8) d.push(`M${f(x)} ${y1} L${f(x + SH * 0.62)} ${y0}`);
      return `<g opacity="${op}">
        <path d="${d.join(" ")}" stroke="${color}" stroke-width="0.8"/>
        <path d="M${x0 + 300} ${y1} L${x0 + 475} ${y0} H${x0 + 540} L${x0 + 365} ${y1} Z" fill="${color}" opacity="0.35"/>
      </g>`;
    }
    case "arcs": {
      const rings: string[] = [];
      for (let r = 26; r < 640; r += 12) rings.push(`<circle cx="${x1}" cy="${y1}" r="${r}"/>`);
      return `<g fill="none" stroke="${color}" stroke-width="0.85" opacity="${op}">${rings.join("")}</g>`;
    }
    case "dots": {
      const dots: string[] = [];
      for (let y = y0 + 5; y < y1; y += 9)
        for (let x = x0 + 5 + ((y / 9) % 2) * 4.5; x < x1; x += 9) {
          const r = 0.35 + 2.7 * ((x - x0) / MAIN_W) ** 1.4;
          dots.push(`<circle cx="${f(x)}" cy="${f(y)}" r="${f(r)}"/>`);
        }
      return `<g fill="${color}" opacity="${op}">${dots.join("")}</g>`;
    }
    case "ribbon": {
      const lines: string[] = [];
      for (let k = 0; k < 9; k++) {
        const o = k * 7;
        lines.push(`M${x0} ${y0 + 200 + o} C ${x0 + 150} ${y0 + 120 + o}, ${x0 + 300} ${y0 + 270 + o}, ${x1} ${y0 + 150 + o}`);
      }
      return `<g opacity="${op}">
        <path d="M${x0} ${y0 + 190} C ${x0 + 150} ${y0 + 110}, ${x0 + 300} ${y0 + 260}, ${x1} ${y0 + 140} V${y1} H${x0} Z" fill="${color}" opacity="0.22"/>
        <path d="M${x0} ${y0 + 250} C ${x0 + 160} ${y0 + 180}, ${x0 + 330} ${y0 + 300}, ${x1} ${y0 + 215} V${y1} H${x0} Z" fill="${color}" opacity="0.3"/>
        <path d="${lines.join(" ")}" fill="none" stroke="${color}" stroke-width="1"/>
      </g>`;
    }
  }
}

function foilLogo(x: number, y: number, text: string, sub: string): string {
  return `<g transform="translate(${x} ${y})">
      <rect width="22" height="22" rx="5.5" fill="${BRAND_TEAL}"/>
      <path d="M15 6.6 A6 6 0 1 0 15 15.4" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round"/>
      <path d="M11 8.6 L11.7 10.3 L13.4 11 L11.7 11.7 L11 13.4 L10.3 11.7 L8.6 11 L10.3 10.3 Z" fill="#8FE0D4"/>
      <text x="29" y="10.5" font-family="${FONT}" font-size="10.5" font-weight="800" letter-spacing="2" fill="${text}">CELESTRA</text>
      <text x="29" y="20" font-family="${FONT}" font-size="6.6" font-weight="600" letter-spacing="0.6" fill="${sub}">Pharmaceuticals Ltd.</text>
    </g>`;
}

function scratchPanel(x: number, y: number, w: number, h: number, secret: string | null): string {
  const hatch: string[] = [];
  for (let i = -h; i < w; i += 6) hatch.push(`M${x + i} ${y + h} l${h} ${-h}`);
  const clip = `<clipPath id="scratchClip"><rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/></clipPath>`;
  const panel = `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="url(#silver)"/>
      <path d="${hatch.join(" ")}" stroke="#FFFFFF" stroke-opacity="${secret ? 0.28 : 0.55}" stroke-width="1" clip-path="url(#scratchClip)"/>
      <rect x="${x}" y="${y}" width="${w}" height="${h}" rx="7" fill="none" stroke="#6F7B7F" stroke-width="0.9"/>`;
  const head = `<text x="${x + w / 2}" y="${y + 13}" text-anchor="middle" font-family="${FONT}" font-size="6.8" font-weight="800" letter-spacing="1.2" fill="#4A5558">SCRATCH · SECRET CODE</text>`;
  if (secret) {
    const g = secret.split("-");
    const lines = [0, 2, 4, 6].map(
      (k, n) =>
        `<text x="${x + w / 2}" y="${y + 36 + n * 21}" text-anchor="middle" font-family="${MONO}" font-size="16" font-weight="700" fill="${INK}">${esc(g.slice(k, k + 2).join("-"))}</text>`,
    );
    return `${clip}${panel}${head}${lines.join("")}`;
  }
  const marks = `M${x + 12} ${y + 34} q26 -8 52 2 t44 -3 M${x + 14} ${y + h - 22} q30 8 60 -2 t36 4`;
  return `${clip}${panel}
      <path d="${marks}" fill="none" stroke="#FFFFFF" stroke-opacity="0.85" stroke-width="2.4" stroke-linecap="round"/>
      ${head}
      <text x="${x + w / 2}" y="${y + h / 2 + 4}" text-anchor="middle" font-family="${FONT}" font-size="13" font-weight="800" letter-spacing="1.6" fill="#66727A">SCRATCH</text>
      <text x="${x + w / 2}" y="${y + h / 2 + 18}" text-anchor="middle" font-family="${FONT}" font-size="8" font-weight="700" letter-spacing="1.2" fill="#66727A">HERE</text>`;
}

/**
 * Printed (foil) side of the strip, the label pack. Tablet pockets fill the
 * whole strip; the brand design is printed over them, and one end carries,
 * top to bottom, the small QR, Pack ID / batch / serial / dates and the
 * scratch-off code, still on top of the last column of tablets.
 * Pass `label` for one specific pack; leave it out for the catalog picture.
 */
export function stripSvg(p: Product, label?: StripLabel): string {
  const c = p.packColor.hex;
  const s = p.strip;
  const silver = s.foil === "silver";
  const ink = silver ? "#1E2629" : printInk(c);
  const brandInk = silver ? textOnWhite(c) : ink;
  const patternColor = silver ? c : ink === PRINT_DARK ? "#FFFFFF" : mix(c, "#FFFFFF", 0.45);
  const { lic, dar } = licenceNumbers(p.slug);
  const units = unitWord(p);
  const [name, suffix] = brandParts(p.brand);
  const generic = `${p.genericName} ${p.strength}`;
  const { shadow, edge } = shadowAndEdge(silver ? "#8A9498" : mix(c, "#000000", 0.35));
  const title = label
    ? `${p.brand} strip ${label.packId}, printed side`
    : `${p.brand} strip of ${p.unitsPerStrip} ${units.toLowerCase()}, printed side`;
  const l = label ?? {
    packId: "CL-XXXX-XXX",
    batchNo: "XXXX",
    serialNo: "XXX",
    mfg: "MM/YYYY",
    exp: "MM/YYYY",
    qrText: "Celestra Pharmaceuticals sample strip. Scan the QR code on a real strip to verify it.",
    secret: null,
  };

  const repeatUnit = `${name}® ${suffix}  ·  ${generic}  ·  `;
  const repeatRow = esc(repeatUnit.repeat(5));
  const bigFs = Math.min(168, 330 / (Math.max(1, suffix.length) * 0.7));
  const brandFs = Math.min(50, 300 / (name.length * 0.6));
  const genFs = Math.min(16, 330 / (generic.length * 0.55));
  const colX = COL_X + 9;
  const colW = CW - 18;
  const qr = 72;
  const coding = (y: number, text: string, bold = false, size = 9.8) =>
    `<text x="${colX + colW / 2}" y="${y}" text-anchor="middle" font-family="${MONO}" font-size="${size}" font-weight="${bold ? 800 : 700}" fill="${ink}">${esc(text)}</text>`;
  const cell = cells();

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${STRIP_SIZE.width} ${STRIP_SIZE.height}" width="${STRIP_SIZE.width}" height="${STRIP_SIZE.height}" role="img" aria-labelledby="t">
  <title id="t">${esc(title)}</title>
  <defs>
    ${commonDefs()}
    <linearGradient id="foil" x1="0" y1="0" x2="1" y2="0.45">
      ${
        silver
          ? `<stop offset="0" stop-color="#D9DEE1"/>
      <stop offset="0.25" stop-color="#F5F7F8"/>
      <stop offset="0.5" stop-color="#DCE1E4"/>
      <stop offset="0.74" stop-color="#F7F8F9"/>
      <stop offset="1" stop-color="#C9D0D4"/>`
          : `<stop offset="0" stop-color="${mix(c, "#FFFFFF", 0.16)}"/>
      <stop offset="0.24" stop-color="${c}"/>
      <stop offset="0.46" stop-color="${mix(c, "#FFFFFF", 0.2)}"/>
      <stop offset="0.62" stop-color="${c}"/>
      <stop offset="1" stop-color="${mix(c, "#000000", 0.16)}"/>`
      }
    </linearGradient>
    <radialGradient id="pocket" cx="0.4" cy="0.36" r="0.66">
      <stop offset="0" stop-color="#FFFFFF" stop-opacity="${silver ? 0.5 : 0.26}"/>
      <stop offset="0.5" stop-color="#FFFFFF" stop-opacity="0.06"/>
      <stop offset="0.86" stop-color="#000000" stop-opacity="0.07"/>
      <stop offset="1" stop-color="#000000" stop-opacity="0.2"/>
    </radialGradient>
    <linearGradient id="silver" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#E6EAEB"/>
      <stop offset="0.5" stop-color="#C2C9CC"/>
      <stop offset="1" stop-color="#DCE1E2"/>
    </linearGradient>
    <mask id="noPockets">
      <rect width="${STRIP_SIZE.width}" height="${STRIP_SIZE.height}" fill="#FFFFFF"/>
      ${cell.map(({ cx, cy }) => pillOutline(s.pill, cx, cy, 'fill="#000000"', 7)).join("")}
    </mask>
    <clipPath id="mainArea"><rect x="${SX}" y="${SY}" width="${MAIN_W}" height="${SH}"/></clipPath>
  </defs>

  ${shadow}
  <g clip-path="url(#body)">
    <rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="url(#foil)"/>
    <rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="url(#seal)" mask="url(#noPockets)"/>

    <!-- background print design -->
    <g clip-path="url(#mainArea)">${patternArt(s.pattern, patternColor, silver ? 0.5 : 0.4)}</g>

    <!-- tablet pockets pressing through the foil (all 10, including under the QR column) -->
    ${cell
      .map(
        ({ cx, cy }) => `${pillOutline(s.pill, cx, cy, 'fill="url(#pocket)"', 7)}
    ${pillOutline(s.pill, cx, cy, `fill="none" stroke="${silver ? "#7F8A8F" : mix(c, "#000000", 0.3)}" stroke-opacity="0.55" stroke-width="2" filter="url(#b1)"`, 7)}
    ${pillOutline(s.pill, cx - 1.5, cy - 1.5, 'fill="none" stroke="#FFFFFF" stroke-opacity="0.45" stroke-width="1.4" filter="url(#b1)"', 4)}`,
      )
      .join("\n    ")}
    ${perforations(silver ? "#4F5A5F" : mix(c, "#000000", 0.5))}

    <!-- product print over the tablets -->
    <g clip-path="url(#mainArea)">
      <text x="${SX + 6}" y="${SY + 13}" font-family="${FONT}" font-size="8.2" font-weight="700" fill="${ink}" opacity="0.85">${repeatRow}</text>
      <g transform="translate(${SX + MAIN_W} ${SY + SH}) rotate(180)">
        <text x="6" y="13" font-family="${FONT}" font-size="8.2" font-weight="700" fill="${ink}" opacity="0.85">${repeatRow}</text>
      </g>
      ${suffix ? `<text x="${SX + MAIN_W * 0.71}" y="${SY + 212}" text-anchor="middle" font-family="${HEAVY}" font-size="${bigFs}" font-weight="900" fill="${brandInk}" opacity="0.13">${esc(suffix)}</text>` : ""}
      <text x="${SX + 30}" y="${SY + 116}" font-family="${FONT}" font-size="${brandFs}" font-weight="800" letter-spacing="-0.5" fill="${brandInk}">${esc(name)}<tspan font-size="${brandFs * 0.34}" dy="${-brandFs * 0.42}">®</tspan></text>
      <text x="${SX + 32}" y="${SY + 143}" font-family="${FONT}" font-size="${genFs}" font-weight="600" fill="${ink}">${esc(generic)}</text>
      <text x="${SX + 32}" y="${SY + 162}" font-family="${FONT}" font-size="9.6" font-weight="600" fill="${ink}" opacity="0.85">${p.unitsPerStrip} ${units} · Each ${p.form} contains ${esc(generic)}</text>
      <rect x="${SX + MAIN_W - 52}" y="${SY + 26}" width="34" height="20" rx="4" fill="none" stroke="${ink}" stroke-width="1.4"/>
      <text x="${SX + MAIN_W - 35}" y="${SY + 40.5}" text-anchor="middle" font-family="${FONT}" font-size="11.5" font-weight="800" fill="${ink}">Rx</text>
      ${foilLogo(SX + 30, SY + 196, silver ? BRAND_TEAL : ink, ink)}
      <text x="${SX + 32}" y="${SY + 240}" font-family="${FONT}" font-size="7.8" font-weight="600" fill="${ink}" opacity="0.9">Store below 25°C · Keep out of reach of children</text>
      <text x="${SX + MAIN_W - 14}" y="${SY + 228}" text-anchor="end" font-family="${FONT}" font-size="8" font-weight="600" fill="${ink}">Mfg. Lic. No. ${esc(lic)}</text>
      <text x="${SX + MAIN_W - 14}" y="${SY + 240}" text-anchor="end" font-family="${FONT}" font-size="8" font-weight="600" fill="${ink}">DAR No. ${esc(dar)}</text>
    </g>

    <!-- top to bottom on the last column of tablets: QR, coding, scratch code -->
    <rect x="${colX + (colW - qr) / 2 - 3}" y="${SY + 8}" width="${qr + 6}" height="${qr + 6}" rx="3" fill="#FFFFFF"/>
    ${qrSvg(l.qrText, colX + (colW - qr) / 2, SY + 11, qr)}
    <text x="${colX + colW / 2}" y="${SY + 96}" text-anchor="middle" font-family="${FONT}" font-size="7" font-weight="700" fill="${ink}">Scan to verify</text>
    ${coding(SY + 110, l.packId, true, 11)}
    ${coding(SY + 123, `B.No. ${l.batchNo}`)}
    ${coding(SY + 135, `S.No. ${l.serialNo}`)}
    ${coding(SY + 147, `Mfg. ${l.mfg}`)}
    ${coding(SY + 159, `Exp. ${l.exp}`, true)}
    ${scratchPanel(colX + 2, SY + 166, colW - 4, 108, l.secret)}

    <!-- light sheen across the foil -->
    <path d="M${SX + 60} ${SY + SH} L${SX + 250} ${SY} H${SX + 330} L${SX + 140} ${SY + SH} Z" fill="#FFFFFF" opacity="0.12" filter="url(#b8)"/>
  </g>
  ${edge}
</svg>
`;
}

/** Front of the strip: blister pockets over silver foil, every pocket holding its tablet. */
export function stripFrontSvg(p: Product): string {
  const s = p.strip;
  const units = unitWord(p);
  const cell = cells();
  const { shadow, edge } = shadowAndEdge("#8A9498");
  const tint = s.film === "amber" ? "#C8801E" : s.film === "blue" ? "#4F9BE0" : "#FFFFFF";
  const tintOp = s.film === "clear" ? 0.06 : 0.17;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${STRIP_SIZE.width} ${STRIP_SIZE.height}" width="${STRIP_SIZE.width}" height="${STRIP_SIZE.height}" role="img" aria-labelledby="t">
  <title id="t">${esc(`${p.brand} strip of ${p.unitsPerStrip} ${units.toLowerCase()}, front with blister pockets`)}</title>
  <defs>
    ${commonDefs()}
    ${pillDefs(s)}
    <linearGradient id="alu" x1="0" y1="0" x2="1" y2="0.5">
      <stop offset="0" stop-color="#C6CCD0"/>
      <stop offset="0.28" stop-color="#EDF0F2"/>
      <stop offset="0.5" stop-color="#CFD5D8"/>
      <stop offset="0.72" stop-color="#F2F4F5"/>
      <stop offset="1" stop-color="#B6BEC3"/>
    </linearGradient>
    <radialGradient id="dome" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${tint}" stop-opacity="${tintOp}"/>
      <stop offset="0.78" stop-color="${tint}" stop-opacity="${tintOp + 0.08}"/>
      <stop offset="1" stop-color="#4E5A60" stop-opacity="0.4"/>
    </radialGradient>
    <mask id="noPockets">
      <rect width="${STRIP_SIZE.width}" height="${STRIP_SIZE.height}" fill="#FFFFFF"/>
      ${cell.map(({ cx, cy }) => pillOutline(s.pill, cx, cy, 'fill="#000000"', 9)).join("")}
    </mask>
  </defs>

  ${shadow}
  <g clip-path="url(#body)">
    <rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="url(#alu)"/>
    <rect x="${SX}" y="${SY}" width="${SW}" height="${SH}" fill="url(#seal)" mask="url(#noPockets)"/>
    ${perforations("#5E6A70")}

    ${cell
      .map(
        ({ cx, cy, i }) => `${pillOutline(s.pill, cx + 4, cy + 6, 'fill="#000000" opacity="0.2" filter="url(#b3)"', 8)}
    ${pillOutline(s.pill, cx, cy, 'fill="#EEF1F3"', 7)}
    ${pill(s, cx, cy, i)}
    ${pillOutline(s.pill, cx, cy, 'fill="url(#dome)" stroke="#FFFFFF" stroke-opacity="0.9" stroke-width="1.8"', 7)}
    ${pillOutline(s.pill, cx, cy, 'fill="none" stroke="#6F7B80" stroke-opacity="0.45" stroke-width="1"', 9)}
    ${domeGlint(s.pill, cx, cy)}`,
      )
      .join("\n    ")}

    <path d="M${SX + 120} ${SY + SH} L${SX + 320} ${SY} H${SX + 400} L${SX + 200} ${SY + SH} Z" fill="#FFFFFF" opacity="0.14" filter="url(#b8)"/>
  </g>
  ${edge}
</svg>
`;
}

/* ---------------------------------------------------------------- home page hero scene */

// Isometric axes on screen: u = box length (up-right), v = box width (down-right), w = up.
const ISO = { ux: 0.866, uy: -0.5, vx: 0.866, vy: 0.5 } as const;
const isoTop = (x: number, y: number) => `matrix(${ISO.ux} ${ISO.uy} ${ISO.vx} ${ISO.vy} ${x} ${y})`;
const isoSideU = (x: number, y: number) => `matrix(${ISO.ux} ${ISO.uy} 0 1 ${x} ${y})`; // plane of u and down
const isoSideV = (x: number, y: number) => `matrix(${ISO.vx} ${ISO.vy} 0 1 ${x} ${y})`; // plane of v and down

/** Small coloured squares, like a printed mosaic, inside a w x h area. */
function mosaic(c: string, x0: number, w: number, h: number, seed: number): string {
  const tones = [mix(c, "#FFFFFF", 0.25), mix(c, "#FFFFFF", 0.5), mix(c, "#000000", 0.18), "#FFFFFF", mix(c, "#FFFFFF", 0.7)];
  const out: string[] = [];
  let k = seed;
  for (let y = 4; y < h; y += 10)
    for (let x = x0 + 4; x < x0 + w; x += 10) {
      k = (Math.imul(k, 1103515245) + 12345) >>> 0;
      const t = tones[k % tones.length]!;
      const op = 0.25 + ((k >>> 8) % 60) / 100;
      out.push(`<rect x="${x}" y="${y}" width="6" height="6" fill="${t}" opacity="${op.toFixed(2)}"/>`);
    }
  return out.join("");
}

function heroBox(p: Product, id: string, L: number, W: number, H: number): { top: string; front: string; end: string } {
  const c = p.packColor.hex;
  const name = splitBrand(p.brand);
  const units = unitWord(p);
  const ink = inkOn(c);
  const wave = `M${L * 0.66} 0 C ${L * 0.6} ${W * 0.4}, ${L * 0.75} ${W * 0.62}, ${L * 0.68} ${W} L ${L} ${W} L ${L} 0 Z`;
  const top = `<clipPath id="${id}t"><path d="${wave}"/></clipPath>
      <rect width="${L}" height="${W}" fill="#FBFCFC"/>
      <path d="${wave}" fill="${c}"/>
      <g clip-path="url(#${id}t)">${mosaic(c, L * 0.58, L * 0.42, W, 7)}</g>
      ${logo(14, 12, 0.85)}
      <rect x="${L * 0.5}" y="12" width="28" height="17" rx="4" fill="none" stroke="${INK}" stroke-width="1.3"/>
      <text x="${L * 0.5 + 14}" y="24.5" text-anchor="middle" font-family="${FONT}" font-size="10" font-weight="800" fill="${INK}">Rx</text>
      <text x="14" y="${W * 0.48}" font-family="${FONT}" font-size="30" font-weight="800" letter-spacing="-0.4" fill="${INK}">${esc(name)}</text>
      <text x="15" y="${W * 0.48 + 21}" font-family="${FONT}" font-size="15" font-weight="700" fill="${textOnWhite(c)}">${esc(p.strength)}</text>
      <text x="15" y="${W * 0.48 + 37}" font-family="${FONT}" font-size="9.5" font-weight="500" fill="${MUTED}">${esc(`${p.genericName} ${units}`)}</text>
      <text x="15" y="${W - 13}" font-family="${FONT}" font-size="8" font-weight="700" fill="${INK}">${p.unitsPerPack} ${units} · ${p.unitsPerPack / p.unitsPerStrip} strips × ${p.unitsPerStrip}</text>
      <text x="${L - 14}" y="${W - 28}" text-anchor="end" font-family="${FONT}" font-size="26" font-weight="800" fill="${ink}">${p.unitsPerPack}</text>
      <text x="${L - 14}" y="${W - 15}" text-anchor="end" font-family="${FONT}" font-size="9" font-weight="700" fill="${ink}">${units}</text>
      <rect width="${L}" height="${W}" fill="none" stroke="#C9D3D5"/>`;
  const front = `<rect width="${L}" height="${H}" fill="#F4F6F7"/>
      <rect x="${L * 0.69}" width="${L * 0.31}" height="${H}" fill="${c}"/>
      <clipPath id="${id}f"><rect x="${L * 0.69}" width="${L * 0.31}" height="${H}"/></clipPath>
      <g clip-path="url(#${id}f)">${mosaic(c, L * 0.69, L * 0.31, H, 3)}</g>
      <text x="12" y="${H * 0.42}" font-family="${FONT}" font-size="14" font-weight="800" fill="${INK}">${esc(p.brand)}</text>
      <text x="12" y="${H * 0.42 + 14}" font-family="${FONT}" font-size="8" font-weight="600" fill="${textOnWhite(c)}">${esc(`${p.genericName} ${p.strength}`)}</text>
      <text x="12" y="${H - 8}" font-family="${FONT}" font-size="5.6" font-weight="700" letter-spacing="1" fill="${MUTED}">CELESTRA PHARMACEUTICALS LTD.</text>
      <rect width="${L}" height="${H}" fill="#0B2B2E" opacity="0.06"/>
      <rect width="${L}" height="${H}" fill="none" stroke="#B9C4C7"/>`;
  const end = `<rect width="${W}" height="${H}" fill="${c}"/>
      <clipPath id="${id}e"><rect width="${W}" height="${H}"/></clipPath>
      <g clip-path="url(#${id}e)">${mosaic(c, 0, W, H, 11)}</g>
      <text x="${W / 2}" y="${H / 2 + 5}" text-anchor="middle" font-family="${FONT}" font-size="14" font-weight="800" letter-spacing="1" fill="${ink}">${esc(name)}</text>
      <rect width="${W}" height="${H}" fill="#0B2B2E" opacity="0.16"/>
      <rect width="${W}" height="${H}" fill="none" stroke="#9FAEB2"/>`;
  return { top, front, end };
}

export const HERO_SIZE = { x: 138, y: -6, width: 512, height: 476 } as const;

/**
 * Home page hero picture: a closed Celestra box behind, an open box in front
 * and a blister strip lying across its opening, in a 3D (isometric) view.
 */
export function heroSceneSvg(p: Product): string {
  const L = 290;
  const W = 150;
  const H = 56;
  const back = { x: 250, y: 205 };
  const front = { x: 160, y: 360 };
  const b1 = heroBox(p, "a", L, W, H);
  const b2 = heroBox(p, "b", L, W, H);
  // Tuck flap of the open box: hinged on the top edge of its right end, opened outwards.
  const flapDir = { x: 0.85 * ISO.ux, y: 0.85 * ISO.uy - 0.53 };
  const flapHinge = { x: front.x + ISO.ux * L, y: front.y + ISO.uy * L - H };
  const FLAP = 38;
  const stripFront = svgDataUrl(stripFrontSvg(p));
  const stripPrinted = svgDataUrl(stripSvg(p));
  const SL = 276; // strip length on the box, local units
  const SW = (SL * STRIP_SIZE.height) / STRIP_SIZE.width;

  const shadowPoly = (o: { x: number; y: number }) =>
    `${o.x},${o.y} ${o.x + ISO.ux * L},${o.y + ISO.uy * L} ${o.x + ISO.ux * L + ISO.vx * W},${o.y + ISO.uy * L + ISO.vy * W} ${o.x + ISO.vx * W},${o.y + ISO.vy * W}`;

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="${HERO_SIZE.x} ${HERO_SIZE.y} ${HERO_SIZE.width} ${HERO_SIZE.height}" width="${HERO_SIZE.width}" height="${HERO_SIZE.height}" role="img" aria-labelledby="t">
  <title id="t">${esc(`Celestra ${p.brand} boxes with a blister strip of ${p.unitsPerStrip} ${unitWord(p).toLowerCase()}`)}</title>
  <defs>
    <filter id="soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="soft4" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4"/></filter>
    <linearGradient id="lidIn" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#E3E8EA"/>
      <stop offset="1" stop-color="#F3F5F6"/>
    </linearGradient>
  </defs>

  <!-- table shadows -->
  <polygon points="${shadowPoly({ x: back.x + 14, y: back.y + 10 })}" fill="#0B2B2E" opacity="0.18" filter="url(#soft)"/>
  <polygon points="${shadowPoly({ x: front.x + 14, y: front.y + 10 })}" fill="#0B2B2E" opacity="0.2" filter="url(#soft)"/>

  <!-- closed box (back) -->
  <g transform="${isoTop(back.x, back.y - H)}">${b1.top}</g>
  <g transform="${isoSideU(back.x + ISO.vx * W, back.y + ISO.vy * W - H)}">${b1.front}</g>
  <g transform="${isoSideV(back.x, back.y - H)}">${b1.end}</g>

  <!-- open box (front): inside, outer walls, open tuck flap -->
  <g transform="${isoSideU(front.x, front.y - H)}"><rect width="${L}" height="${H}" fill="#D5DBDE"/></g>
  <g transform="${isoSideV(front.x + ISO.ux * L, front.y + ISO.uy * L - H)}"><rect width="${W}" height="${H}" fill="#C4CCD0"/></g>
  <g transform="${isoTop(front.x, front.y)}">
    <rect width="${L}" height="${W}" fill="#E5E9EB"/>
    <image href="${stripPrinted}" x="10" y="14" width="${SL - 10}" height="${((SL - 10) * STRIP_SIZE.height) / STRIP_SIZE.width}" preserveAspectRatio="none"/>
  </g>
  <g transform="${isoSideU(front.x + ISO.vx * W, front.y + ISO.vy * W - H)}">${b2.front}</g>
  <g transform="${isoSideV(front.x, front.y - H)}">${b2.end}</g>
  <path d="M${front.x} ${front.y - H} l${ISO.vx * W} ${ISO.vy * W} l${ISO.ux * L} ${ISO.uy * L}" fill="none" stroke="#FFFFFF" stroke-width="1.6" opacity="0.9"/>
  <g transform="matrix(${ISO.vx} ${ISO.vy} ${flapDir.x} ${flapDir.y} ${flapHinge.x} ${flapHinge.y})">
    <path d="M0 0 L14 ${FLAP} Q${W / 2} ${FLAP + 6} ${W - 14} ${FLAP} L${W} 0 Z" fill="url(#lidIn)" stroke="#B9C4C7"/>
  </g>

  <!-- strip lying across the opening -->
  <g transform="${isoTop(front.x, front.y - H - 4)}">
    <g transform="translate(-6 40) rotate(-11)">
      <rect x="6" y="10" width="${SL - 12}" height="${SW - 18}" rx="8" fill="#0B2B2E" opacity="0.35" filter="url(#soft4)" transform="translate(5 9)"/>
      <image href="${stripFront}" width="${SL}" height="${SW}" preserveAspectRatio="none"/>
    </g>
  </g>
</svg>
`;
}

/** An SVG string as an <img> source (keeps each label's ids isolated). */
export function svgDataUrl(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
