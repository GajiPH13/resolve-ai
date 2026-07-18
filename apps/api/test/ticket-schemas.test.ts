import { describe, expect, it } from 'vitest';
import {
  createTicketMessageSchema,
  createTicketSchema,
  listTicketsSchema,
  updateTicketSchema,
} from '../src/tickets/ticket.schemas.js';

describe('ticket input validation', () => {
  it('normalizes a valid ticket', () => {
    const result = createTicketSchema.parse({
      subject: '  Login failure ',
      description: ' Cannot access the portal ',
      tags: [' auth '],
    });
    expect(result).toMatchObject({ subject: 'Login failure', tags: ['auth'], priority: 'normal' });
  });
  it('rejects unknown tenant context and oversized input', () => {
    expect(
      createTicketSchema.safeParse({
        subject: 'Help',
        description: 'Issue',
        organizationId: crypto.randomUUID(),
      }).success,
    ).toBe(false);
    expect(
      createTicketSchema.safeParse({ subject: 'x'.repeat(161), description: 'Issue' }).success,
    ).toBe(false);
  });
  it('validates messages, transitions and bounded pagination input', () => {
    expect(createTicketMessageSchema.safeParse({ kind: 'secret', body: 'note' }).success).toBe(
      false,
    );
    expect(updateTicketSchema.safeParse({}).success).toBe(false);
    expect(listTicketsSchema.safeParse({ limit: 500 }).success).toBe(false);
  });
});
