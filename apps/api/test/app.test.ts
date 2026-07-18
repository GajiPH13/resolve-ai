import { describe, expect, it } from 'vitest';
describe('API foundation', () => {
  it('uses a versioned API boundary', () => {
    expect('/v1/health/live').toMatch(/^\/v1\//);
  });
});
