import { formatEther } from "viem";

const dateFmt = new Intl.DateTimeFormat("en-GB", { day: "2-digit", month: "short", year: "numeric" });
const dateTimeFmt = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

/** On-chain timestamps are seconds. */
export function formatChainDate(seconds: number): string {
  return dateFmt.format(new Date(seconds * 1000));
}

export function formatDateTime(value: string | Date): string {
  return dateTimeFmt.format(typeof value === "string" ? new Date(value) : value);
}

export function formatEth(wei: bigint): string {
  const s = formatEther(wei);
  const [whole, frac = ""] = s.split(".");
  const trimmed = frac.slice(0, 6).replace(/0+$/, "");
  return `${whole}${trimmed ? `.${trimmed}` : ""} ETH`;
}

export function shortAddress(address: string): string {
  return `${address.slice(0, 6)}…${address.slice(-4)}`;
}

export function nowSeconds(): number {
  return Math.floor(Date.now() / 1000);
}
