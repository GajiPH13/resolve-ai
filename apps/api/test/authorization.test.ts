import { describe, expect, it } from 'vitest';
import { hasPermission } from '../src/organizations/authorization.js';

describe('organization permission matrix', () => {
  it('allows administrators to manage settings and members', () => {
    expect(hasPermission('organization_admin', 'organization.update')).toBe(true);
    expect(hasPermission('organization_admin', 'members.update')).toBe(true);
  });
  it.each(['customer', 'support_agent', 'team_lead'] as const)(
    'denies elevated permissions to %s',
    (role) => {
      expect(hasPermission(role, 'organization.update')).toBe(false);
      expect(hasPermission(role, 'members.read')).toBe(false);
      expect(hasPermission(role, 'members.update')).toBe(false);
    },
  );
  it('limits customers to creating and reading their own tickets', () => {
    expect(hasPermission('customer', 'tickets.create')).toBe(true);
    expect(hasPermission('customer', 'tickets.read.own')).toBe(true);
    expect(hasPermission('customer', 'tickets.read.all')).toBe(false);
    expect(hasPermission('customer', 'tickets.note')).toBe(false);
    expect(hasPermission('customer', 'tickets.update')).toBe(false);
  });
  it('reserves assignment for leads and administrators', () => {
    expect(hasPermission('support_agent', 'tickets.assign')).toBe(false);
    expect(hasPermission('team_lead', 'tickets.assign')).toBe(true);
    expect(hasPermission('organization_admin', 'tickets.assign')).toBe(true);
  });
});
