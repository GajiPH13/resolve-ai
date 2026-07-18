import { describe, expect, it } from 'vitest';
import { hasPermission } from '../src/organizations/authorization.js';
import { buildVectorSearchPipeline } from '../src/knowledge/retrieval.js';
import { retrievalSchema, uploadMetadataSchema } from '../src/knowledge/knowledge.schemas.js';

describe('knowledge authorization and validation', () => {
  it('reserves document management for administrators', () => {
    expect(hasPermission('organization_admin', 'knowledge.manage')).toBe(true);
    for (const role of ['customer', 'support_agent', 'team_lead'] as const)
      expect(hasPermission(role, 'knowledge.manage')).toBe(false);
    expect(hasPermission('customer', 'knowledge.retrieve')).toBe(false);
  });
  it('rejects unknown upload and retrieval fields', () => {
    expect(
      uploadMetadataSchema.safeParse({
        title: 'Policy',
        accessScope: 'support',
        organizationId: crypto.randomUUID(),
      }).success,
    ).toBe(false);
    expect(retrievalSchema.safeParse({ query: '', limit: 100 }).success).toBe(false);
  });
  it('places all permission filters inside vector search', () => {
    const organizationId = crypto.randomUUID();
    const first = buildVectorSearchPipeline(organizationId, false, [1, 0], 5)[0] as {
      $vectorSearch: { filter: Record<string, unknown> };
    };
    expect(first.$vectorSearch.filter).toEqual({
      organizationId,
      active: true,
      deletedAt: null,
      accessScope: { $in: ['support'] },
    });
  });
});
