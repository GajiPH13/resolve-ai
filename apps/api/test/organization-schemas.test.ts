import { describe, expect, it } from 'vitest';
import {
  createOrganizationSchema,
  updateOrganizationSchema,
} from '../src/organizations/organization.schemas.js';

describe('organization input validation', () => {
  it('normalizes a valid slug and accepts an IANA timezone', () => {
    expect(
      createOrganizationSchema.parse({
        name: 'Acme Support',
        slug: 'acme-support',
        timezone: 'Europe/Berlin',
      }).slug,
    ).toBe('acme-support');
  });
  it.each([
    { name: 'A', slug: '../other', timezone: 'Europe/Berlin' },
    { name: 'Acme', slug: 'acme', timezone: 'Not/AZone' },
  ])('rejects unsafe input', (input) =>
    expect(createOrganizationSchema.safeParse(input).success).toBe(false),
  );
  it('rejects unknown settings and malformed branding colors', () => {
    expect(updateOrganizationSchema.safeParse({ secret: 'value' }).success).toBe(false);
    expect(
      updateOrganizationSchema.safeParse({ branding: { primaryColor: 'javascript:red' } }).success,
    ).toBe(false);
  });
  it('rejects unknown organization creation fields', () => {
    expect(
      createOrganizationSchema.safeParse({
        name: 'Acme',
        slug: 'acme',
        timezone: 'UTC',
        organizationId: 'attacker-controlled',
      }).success,
    ).toBe(false);
  });
});
