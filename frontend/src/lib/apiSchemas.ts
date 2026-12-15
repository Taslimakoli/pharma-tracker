import { z } from "zod";

/** zod schemas shared by API routes (input validation) and the browser (response parsing). */

export const hex32 = z.string().regex(/^0x[0-9a-fA-F]{64}$/, "Expected a 32-byte hex value");
export const batchCodeSchema = z.coerce.number().int().min(1).max(2_147_483_647);
export const serialSchema = z.coerce.number().int().min(0).max(65_535);
export const slugSchema = z.string().regex(/^[a-z0-9-]{1,64}$/);

export const proofSchema = z.array(hex32).max(32);

export const uploadBatchSchema = z.object({
  batchCode: batchCodeSchema,
  productSlug: slugSchema,
  packs: z
    .array(z.object({ serial: serialSchema, codeHash: hex32, proof: proofSchema }))
    .min(1)
    .max(1000),
});
export type UploadBatchBody = z.infer<typeof uploadBatchSchema>;

export const packLookupSchema = z.object({
  batchCode: z.number().int(),
  serial: z.number().int(),
  productSlug: z.string(),
  proof: proofSchema,
});
export type PackLookup = z.infer<typeof packLookupSchema>;

export const scanRequestSchema = z.object({
  batchCode: batchCodeSchema,
  serial: serialSchema,
  codeHash: hex32,
});
export type ScanRequest = z.infer<typeof scanRequestSchema>;

export const scanResultSchema = z.object({
  isFirst: z.boolean(),
  count: z.number().int(),
  firstVerifiedAt: z.string().nullable(),
});
export type ScanResult = z.infer<typeof scanResultSchema>;

export const adminStatsSchema = z.object({
  totalScans: z.number().int(),
  packsScanned: z.number().int(),
  packsRegistered: z.number().int(),
  registeredBatchCodes: z.array(z.number().int()),
});
export type AdminStats = z.infer<typeof adminStatsSchema>;

export const apiErrorSchema = z.object({ error: z.string() });
