import resolveai from '@resolveai/eslint-config';
import next from 'eslint-config-next/core-web-vitals';
export default [
  ...resolveai,
  ...next,
  {
    files: ['**/*.{ts,tsx}'],
    rules: {
      '@typescript-eslint/no-deprecated': 'off',
      '@typescript-eslint/no-base-to-string': 'off',
      '@typescript-eslint/no-misused-promises': 'off',
      '@typescript-eslint/require-await': 'off',
    },
  },
];
