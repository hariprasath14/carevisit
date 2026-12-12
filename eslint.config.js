import js from '@eslint/js';
import reactHooks from 'eslint-plugin-react-hooks';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  {
    ignores: [
      '**/node_modules',
      '**/dist',
      '**/.expo',
      '**/expo-env.d.ts',
      'docs',
      'apps/api/src/generated',
    ],
  },
  js.configs.recommended,
  ...tseslint.configs.strict,
  { files: ['apps/web/**/*.tsx', 'apps/mobile/**/*.tsx'], ...reactHooks.configs.flat.recommended },
);
