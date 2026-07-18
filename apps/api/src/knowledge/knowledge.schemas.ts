import { z } from 'zod';

const text = z.string().trim().min(1);
export const documentIdSchema = z.uuid();
export const uploadMetadataSchema = z
  .object({
    title: text.max(200),
    category: z.preprocess(
      (value) => (value === '' ? null : value),
      text.max(80).nullable().optional(),
    ),
    accessScope: z.enum(['support', 'administrators']).default('support'),
  })
  .strict();
export const retrievalSchema = z
  .object({ query: text.max(2_000), limit: z.coerce.number().int().min(1).max(20).default(5) })
  .strict();
export const activeSchema = z.object({ active: z.boolean() }).strict();

export type UploadMetadata = z.infer<typeof uploadMetadataSchema>;
export type RetrievalInput = z.infer<typeof retrievalSchema>;
