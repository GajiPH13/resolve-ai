import { describe, expect, it } from 'vitest';
import { safeRedirect } from './safe-redirect';
describe('safeRedirect', () => {
  it('allows known local paths', () => expect(safeRedirect('/security')).toBe('/security'));
  it.each(['https://evil.test', '//evil.test', '%2F%2Fevil.test', '\\evil.test'])(
    'rejects %s',
    (value) => expect(safeRedirect(value)).toBe('/security'),
  );
});
