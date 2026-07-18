import type { OrganizationRole } from '@resolveai/contracts';

export type Permission =
  | 'organization.read'
  | 'organization.update'
  | 'members.read'
  | 'members.update'
  | 'tickets.create'
  | 'tickets.read.own'
  | 'tickets.read.all'
  | 'tickets.respond'
  | 'tickets.note'
  | 'tickets.update'
  | 'tickets.assign'
  | 'knowledge.read'
  | 'knowledge.manage'
  | 'knowledge.retrieve';
const ROLE_PERMISSIONS: Readonly<Record<OrganizationRole, readonly Permission[]>> = {
  customer: ['organization.read', 'tickets.create', 'tickets.read.own'],
  support_agent: [
    'organization.read',
    'tickets.create',
    'tickets.read.own',
    'tickets.read.all',
    'tickets.respond',
    'tickets.note',
    'tickets.update',
    'knowledge.read',
    'knowledge.retrieve',
  ],
  team_lead: [
    'organization.read',
    'tickets.create',
    'tickets.read.own',
    'tickets.read.all',
    'tickets.respond',
    'tickets.note',
    'tickets.update',
    'tickets.assign',
    'knowledge.read',
    'knowledge.retrieve',
  ],
  organization_admin: [
    'organization.read',
    'organization.update',
    'members.read',
    'members.update',
    'tickets.create',
    'tickets.read.own',
    'tickets.read.all',
    'tickets.respond',
    'tickets.note',
    'tickets.update',
    'tickets.assign',
    'knowledge.read',
    'knowledge.manage',
    'knowledge.retrieve',
  ],
};

export function hasPermission(role: OrganizationRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
