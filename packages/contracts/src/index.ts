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

export const organizationRoleSchema = z.enum([
  'customer',
  'support_agent',
  'team_lead',
  'organization_admin',
]);
export type OrganizationRole = z.infer<typeof organizationRoleSchema>;

export const organizationSchema = z.object({
  id: z.uuid(),
  name: z.string(),
  slug: z.string(),
  timezone: z.string(),
  branding: z.object({ primaryColor: z.string().nullable() }),
  supportEmail: z.string().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Organization = z.infer<typeof organizationSchema>;

export const membershipSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  userId: z.string(),
  role: organizationRoleSchema,
  status: z.enum(['active', 'suspended']),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Membership = z.infer<typeof membershipSchema>;

export const ticketStatusSchema = z.enum([
  'new',
  'triaged',
  'investigating',
  'awaiting_agent_review',
  'awaiting_customer',
  'awaiting_approval',
  'escalated',
  'resolved',
  'closed',
]);
export const ticketPrioritySchema = z.enum(['low', 'normal', 'high', 'urgent']);
export const ticketSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  reference: z.string(),
  subject: z.string(),
  description: z.string(),
  category: z.string().nullable(),
  tags: z.array(z.string()),
  priority: ticketPrioritySchema,
  status: ticketStatusSchema,
  customerUserId: z.string(),
  assignedMembershipId: z.uuid().nullable(),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type Ticket = z.infer<typeof ticketSchema>;
export type TicketStatus = z.infer<typeof ticketStatusSchema>;

export const ticketMessageSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  ticketId: z.uuid(),
  authorUserId: z.string(),
  kind: z.enum(['public', 'internal']),
  body: z.string(),
  createdAt: z.iso.datetime(),
});
export type TicketMessage = z.infer<typeof ticketMessageSchema>;
export const ticketEventSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  ticketId: z.uuid(),
  actorUserId: z.string(),
  type: z.string(),
  fromStatus: ticketStatusSchema.optional(),
  toStatus: ticketStatusSchema.optional(),
  createdAt: z.iso.datetime(),
});
export type TicketEvent = z.infer<typeof ticketEventSchema>;

export const knowledgeStatusSchema = z.enum(['queued', 'processing', 'ready', 'failed']);
export const knowledgeDocumentSchema = z.object({
  id: z.uuid(),
  organizationId: z.uuid(),
  title: z.string(),
  category: z.string().nullable(),
  accessScope: z.enum(['support', 'administrators']),
  status: knowledgeStatusSchema,
  active: z.boolean(),
  deletedAt: z.iso.datetime().nullable(),
  currentVersion: z.number().int().positive(),
  originalFilename: z.string(),
  mediaType: z.enum(['text/plain', 'application/pdf']),
  createdAt: z.iso.datetime(),
  updatedAt: z.iso.datetime(),
});
export type KnowledgeDocument = z.infer<typeof knowledgeDocumentSchema>;

export const knowledgeCitationSchema = z.object({
  documentId: z.uuid(),
  versionId: z.uuid(),
  chunkId: z.uuid(),
  title: z.string(),
  page: z.number().int().positive().nullable(),
  text: z.string(),
  score: z.number(),
});
export type KnowledgeCitation = z.infer<typeof knowledgeCitationSchema>;
