import next from 'eslint-config-next/core-web-vitals';
import ts from 'eslint-config-next/typescript';

const config = [
  { ignores: ['.next/**', 'public/**', 'next-env.d.ts', 'test-results/**', 'playwright-report/**'] },
  ...next,
  ...ts,
  // Avatars are small, already resized and served from our own API.
  { rules: { '@next/next/no-img-element': 'off', '@typescript-eslint/no-unused-vars': ['warn', { varsIgnorePattern: '^_', argsIgnorePattern: '^_' }] } },
];

export default config;
