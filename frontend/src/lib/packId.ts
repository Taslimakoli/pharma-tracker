/** Public pack identifier printed on every pack: CL-{batch 4+ digits}-{serial 3 digits}. */

export interface PackRef {
  batchCode: bigint;
  serial: number;
}

export function formatPackId(batchCode: bigint, serial: number): string {
  return `CL-${batchCode.toString().padStart(4, "0")}-${serial.toString().padStart(3, "0")}`;
}

/** Accepts "CL-0003-017", "cl-3-17" or "CL 0003 017" (case and separators are flexible). */
export function parsePackId(input: string): PackRef | null {
  const m = /^CL[\s-]*(\d{1,10})[\s-]+(\d{1,5})$/i.exec(input.trim());
  if (!m || !m[1] || !m[2]) return null;
  const batchCode = BigInt(m[1]);
  const serial = Number(m[2]);
  if (batchCode < 1n || serial > 0xffffffff) return null;
  return { batchCode, serial };
}

export function formatBatchCode(batchCode: bigint): string {
  return `#${batchCode.toString().padStart(4, "0")}`;
}
