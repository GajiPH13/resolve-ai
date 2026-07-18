import type { TicketStatus } from '@resolveai/contracts';

const transitions: Readonly<Record<TicketStatus, readonly TicketStatus[]>> = {
  new: ['triaged', 'investigating', 'escalated', 'resolved'],
  triaged: ['investigating', 'awaiting_agent_review', 'escalated', 'resolved'],
  investigating: [
    'awaiting_agent_review',
    'awaiting_customer',
    'awaiting_approval',
    'escalated',
    'resolved',
  ],
  awaiting_agent_review: [
    'investigating',
    'awaiting_customer',
    'awaiting_approval',
    'escalated',
    'resolved',
  ],
  awaiting_customer: ['investigating', 'resolved'],
  awaiting_approval: ['investigating', 'escalated', 'resolved'],
  escalated: ['investigating', 'awaiting_customer', 'resolved'],
  resolved: ['closed', 'investigating'],
  closed: [],
};

export const canTransition = (from: TicketStatus, to: TicketStatus): boolean =>
  from === to || transitions[from].includes(to);
