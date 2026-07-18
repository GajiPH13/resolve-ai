import { z } from 'zod';
import { organizationRoleSchema } from '@resolveai/contracts';

const name = z.string().trim().min(2).max(100);
const slug = z
  .string()
  .trim()
  .toLowerCase()
  .min(3)
  .max(50)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const timezone = z
  .string()
  .trim()
  .min(1)
  .max(64)
  .refine((value) => {
    try {
      Intl.DateTimeFormat(undefined, { timeZone: value });
      return true;
    } catch {
      return false;
    }
  }, 'Unknown IANA timezone');
const primaryColor = z
  .string()
  .regex(/^#[0-9a-fA-F]{6}$/)
  .nullable();

export const createOrganizationSchema = z.object({ name, slug, timezone }).strict();
export const updateOrganizationSchema = z
  .object({
    name: name.optional(),
    timezone: timezone.optional(),
    branding: z.object({ primaryColor }).optional(),
    supportEmail: z.email().max(254).nullable().optional(),
  })
  .strict()
  .refine((value) => Object.keys(value).length > 0, 'At least one setting is required');
export const updateMembershipSchema = z
  .object({ role: organizationRoleSchema.exclude(['customer']) })
  .strict();
export const organizationIdSchema = z.uuid();
export const membershipIdSchema = z.uuid();

export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type UpdateOrganizationInput = z.infer<typeof updateOrganizationSchema>;
export type UpdateMembershipInput = z.infer<typeof updateMembershipSchema>;
