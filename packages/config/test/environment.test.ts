import { describe, expect, it } from 'vitest';
import {
  EnvironmentValidationError,
  apiEnvironmentSchema,
  parseEnvironment,
} from '../src/index.js';

describe('environment validation', () => {
  it('reports all missing fields without values', () => {
    expect(() => parseEnvironment(apiEnvironmentSchema, {})).toThrow(EnvironmentValidationError);
    try {
      parseEnvironment(apiEnvironmentSchema, {});
    } catch (error) {
      expect(String(error)).toContain('MONGODB_URI');
      expect(String(error)).toContain('BETTER_AUTH_SECRET');
      expect(String(error)).not.toContain('undefined');
    }
  });
});
