import { z } from 'zod';
export const dependencyStatusSchema = z.enum(['up', 'down']);
export const healthSchema = z.object({
  status: z.enum(['ok', 'error']),
  service: z.string(),
  version: z.string(),
  timestamp: z.iso.datetime(),
  dependencies: z.record(z.string(), dependencyStatusSchema).optional(),
});
export type Health = z.infer<typeof healthSchema>;
