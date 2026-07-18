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
  | 'tickets.assign';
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
  ],
};

export function hasPermission(role: OrganizationRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}
