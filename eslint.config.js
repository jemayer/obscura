import eslint from '@eslint/js';
import tseslint from 'typescript-eslint';

export default tseslint.config(
  eslint.configs.recommended,
  ...tseslint.configs.strictTypeChecked,
  {
    languageOptions: {
      parserOptions: {
        projectService: true,
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
    },
  },
  {
    // Theme tests (ADR-020) have no tsconfig of their own: the nearest one is
    // the root's, which covers src/ only. Type-check them with test/'s.
    files: ['themes/*/tests/**/*.ts'],
    languageOptions: {
      parserOptions: {
        projectService: false,
        project: './test/tsconfig.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
  },
  {
    // In tests, a wrong `!` crashes the test, which fails it — the outcome we
    // want anyway. See ADR-012.
    files: ['test/**/*.ts', 'test/**/*.tsx', 'themes/*/tests/**/*.ts'],
    rules: {
      '@typescript-eslint/no-non-null-assertion': 'off',
    },
  },
  {
    ignores: ['dist/', 'dist-build/', 'node_modules/', 'test/fixtures/'],
  },
);
