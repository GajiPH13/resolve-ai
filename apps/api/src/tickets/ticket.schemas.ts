import { ticketPrioritySchema, ticketStatusSchema } from '@resolveai/contracts';
import { z } from 'zod';

const text = z.string().trim().min(1);
export const createTicketSchema = z
  .object({
    subject: text.max(160),
    description: text.max(20_000),
    category: text.max(80).nullable().optional(),
    tags: z.array(text.max(40)).max(10).default([]),
    priority: ticketPrioritySchema.default('normal'),
  })
  .strict();
export const listTicketsSchema = z
  .object({
    status: ticketStatusSchema.optional(),
    priority: ticketPrioritySchema.optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(50).default(20),
  })
  .strict();
export const createTicketMessageSchema = z
  .object({ kind: z.enum(['public', 'internal']), body: text.max(20_000) })
  .strict();
export const updateTicketSchema = z
  .object({
    status: ticketStatusSchema.optional(),
    priority: ticketPrioritySchema.optional(),
    assignedMembershipId: z.uuid().nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'At least one change is required');
export const ticketIdSchema = z.uuid();

export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type ListTicketsInput = z.infer<typeof listTicketsSchema>;
export type CreateTicketMessageInput = z.infer<typeof createTicketMessageSchema>;
export type UpdateTicketInput = z.infer<typeof updateTicketSchema>;
