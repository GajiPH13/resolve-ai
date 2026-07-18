import { describe, expect, it } from 'vitest';
import { canTransition } from '../src/tickets/ticket.transitions.js';

describe('ticket status transitions', () => {
  it('allows normal investigation and resolution progress', () => {
    expect(canTransition('new', 'triaged')).toBe(true);
    expect(canTransition('triaged', 'investigating')).toBe(true);
    expect(canTransition('investigating', 'resolved')).toBe(true);
    expect(canTransition('resolved', 'closed')).toBe(true);
  });
  it('rejects reopening closed tickets and impossible jumps', () => {
    expect(canTransition('closed', 'investigating')).toBe(false);
    expect(canTransition('new', 'closed')).toBe(false);
  });
  it('treats repeated updates as idempotent', () => {
    expect(canTransition('triaged', 'triaged')).toBe(true);
  });
});
