import js from '@eslint/js';
import tseslint from 'typescript-eslint';
import reactHooks from 'eslint-plugin-react-hooks';
import jsxA11y from 'eslint-plugin-jsx-a11y';
import reactYmne from 'eslint-plugin-react-you-might-not-need-an-effect';
import sonarjs from 'eslint-plugin-sonarjs';
import importX from 'eslint-plugin-import-x';
import { createTypeScriptImportResolver } from 'eslint-import-resolver-typescript';
import unicorn from 'eslint-plugin-unicorn';
import globals from 'globals';

const hooksConfig = reactHooks.configs['recommended-latest'];

// React Compiler-era rules flag measurement and DOM-sync patterns this kit depends on (ResizeObserver
// state, ref merging, derived gradients). Keep them visible as warnings without blocking the gate;
// the component-level refactor is tracked separately.
const compilerRules = Object.fromEntries(
  Object.keys(hooksConfig.rules ?? {})
    .filter((rule) => rule !== 'react-hooks/rules-of-hooks' && rule !== 'react-hooks/exhaustive-deps')
    .map((rule) => [rule, 'warn']),
);

const toWarnings = (rulesObj = {}) =>
  Object.fromEntries(
    Object.entries(rulesObj)
      .filter(([, severity]) => {
        const level = Array.isArray(severity) ? severity[0] : severity;
        return level !== 'off' && level !== 0;
      })
      .map(([rule, severity]) => {
        if (Array.isArray(severity)) {
          return [rule, ['warn', ...severity.slice(1)]];
        }
        return [rule, 'warn'];
      }),
  );

// Newly introduced baseline audit rules stay at 'warn' so CI stays green while counts are tracked.
const ymneWarnRules = toWarnings(reactYmne.configs.recommended.rules);
const sonarjsWarnRules = toWarnings(sonarjs.configs.recommended.rules);
const unicornWarnRules = toWarnings(unicorn.configs.unopinionated.rules);

export default tseslint.config(
  {
    ignores: [
      '**/node_modules/**',
      '**/dist/**',
      '**/.vite/**',
      'packages/core/tokens/**',
      'test-results/**',
      'scripts/preview.ts',
      'packages/ui/test/harness/workbench.tsx',
      '**/*.d.ts',
      '**/*.tgz',
    ],
  },
  js.configs.recommended,
  tseslint.configs.recommended,
  {
    files: ['**/*.{ts,tsx,mts,mjs}'],
    plugins: {
      'import-x': importX,
      sonarjs,
      unicorn,
    },
    languageOptions: {
      ecmaVersion: 2023,
      sourceType: 'module',
      globals: { ...globals.browser, ...globals.node },
    },
    settings: {
      'import-x/resolver-next': [
        createTypeScriptImportResolver({
          alwaysTryTypes: true,
          project: [
            './packages/core/tsconfig.build.json',
            './packages/core/tsconfig.test.json',
            './packages/ui/tsconfig.json',
            './packages/ui/tsconfig.test.json',
          ],
        }),
      ],
    },
    rules: {
      // TypeScript resolves identifiers; no-undef only produces false positives on types and globals.
      'no-undef': 'off',
      '@typescript-eslint/no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrorsIgnorePattern: '^_' },
      ],
      // Prop interfaces that only extend a primitive's props are the public API surface, not dead types.
      '@typescript-eslint/no-empty-object-type': [
        'error',
        { allowInterfaces: 'with-single-extends' },
      ],

      // Import integrity & package boundary rules (warn for baseline tracking).
      'import-x/no-cycle': 'warn',
      'import-x/no-duplicates': 'warn',
      'import-x/no-self-import': 'warn',
      'import-x/no-restricted-paths': [
        'warn',
        {
          zones: [
            {
              target: './packages/core/src',
              from: './packages/ui',
              message: 'packages/core must remain framework-free and cannot import from packages/ui.',
            },
          ],
        },
      ],

      // Complexity, duplication, and code-smell baseline (warn).
      ...sonarjsWarnRules,
      // Duplicates @typescript-eslint/no-deprecated.
      'sonarjs/deprecation': 'off',
      // Stylistic noise on React prop interfaces; tracked separately if desired.
      'sonarjs/prefer-read-only-props': 'off',

      // Curated unicorn bug/dead-code/simplification baseline (warn) with noisy style rules disabled.
      ...unicornWarnRules,
      'unicorn/prevent-abbreviations': 'off',
      'unicorn/filename-case': 'off',
      'unicorn/no-null': 'off',
      'unicorn/no-array-reduce': 'off',
      'unicorn/no-array-for-each': 'off',
      'unicorn/prefer-top-level-await': 'off',
      'unicorn/explicit-length-check': 'off',
      'unicorn/numeric-separators-style': 'off',
      'unicorn/number-literal-case': 'off',
      'unicorn/prefer-ternary': 'off',
      'unicorn/no-negated-condition': 'off',
      'unicorn/prefer-global-this': 'off',
      'unicorn/prefer-module': 'off',
      'unicorn/prefer-node-protocol': 'off',
      'unicorn/prefer-switch': 'off',
      'unicorn/prefer-single-call': 'off',
      'unicorn/no-zero-fractions': 'off',
      'unicorn/consistent-compound-words': 'off',
      'unicorn/expiring-todo-comments': 'off',
      'unicorn/no-lonely-if': 'off',
      'unicorn/import-style': 'off',
      'unicorn/no-anonymous-default-export': 'off',
      'unicorn/no-named-default': 'off',
      'unicorn/require-module-specifiers': 'off',
      'unicorn/prefer-class-fields': 'off',
      'unicorn/prefer-dom-node-append': 'off',
      'unicorn/prefer-dom-node-remove': 'off',
      'unicorn/prefer-dom-node-text-content': 'off',
      'unicorn/prefer-modern-dom-apis': 'off',
      'unicorn/better-dom-traversing': 'off',
      'unicorn/prefer-add-event-listener': 'off',
      'unicorn/prefer-event-target': 'off',
      'unicorn/prefer-default-parameters': 'off',
      'unicorn/prefer-simple-condition-first': 'off',
      'unicorn/no-unnecessary-nested-ternary': 'off',
      'unicorn/prefer-string-raw': 'off',
      'unicorn/prefer-math-trunc': 'off',
      'unicorn/prefer-number-properties': 'off',
      'unicorn/no-hex-escape': 'off',
      'unicorn/escape-case': 'off',
      'unicorn/relative-url-style': 'off',
      'unicorn/text-encoding-identifier-case': 'off',
      'unicorn/require-number-to-fixed-digits-argument': 'off',
      'unicorn/no-useless-undefined': 'off',
    },
  },
  {
    // Type-aware rules mapped directly to each package's tsconfig (projectService only auto-loads tsconfig.json).
    files: ['packages/core/src/**/*.ts'],
    ignores: ['packages/core/src/generate-tokens.ts'],
    languageOptions: {
      parserOptions: {
        project: './packages/core/tsconfig.build.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-unnecessary-condition': 'warn',
      '@typescript-eslint/no-unnecessary-type-assertion': 'warn',
      '@typescript-eslint/no-deprecated': 'warn',
      '@typescript-eslint/switch-exhaustiveness-check': 'warn',
      '@typescript-eslint/consistent-type-imports': 'warn',
    },
  },
  {
    files: ['packages/core/test/**/*.ts'],
    languageOptions: {
      parserOptions: {
        project: './packages/core/tsconfig.test.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-unnecessary-condition': 'warn',
      '@typescript-eslint/no-unnecessary-type-assertion': 'warn',
      '@typescript-eslint/no-deprecated': 'warn',
      '@typescript-eslint/switch-exhaustiveness-check': 'warn',
      '@typescript-eslint/consistent-type-imports': 'warn',
    },
  },
  {
    files: ['packages/ui/src/**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        project: './packages/ui/tsconfig.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-unnecessary-condition': 'warn',
      '@typescript-eslint/no-unnecessary-type-assertion': 'warn',
      '@typescript-eslint/no-deprecated': 'warn',
      '@typescript-eslint/switch-exhaustiveness-check': 'warn',
      '@typescript-eslint/consistent-type-imports': 'warn',
    },
  },
  {
    files: ['packages/ui/test/**/*.{ts,tsx}'],
    languageOptions: {
      parserOptions: {
        project: './packages/ui/tsconfig.test.json',
        tsconfigRootDir: import.meta.dirname,
      },
    },
    rules: {
      '@typescript-eslint/no-floating-promises': 'warn',
      '@typescript-eslint/no-unnecessary-condition': 'warn',
      '@typescript-eslint/no-unnecessary-type-assertion': 'warn',
      '@typescript-eslint/no-deprecated': 'warn',
      '@typescript-eslint/switch-exhaustiveness-check': 'warn',
      '@typescript-eslint/consistent-type-imports': 'warn',
    },
  },
  {
    // Audit React hooks (including custom hooks inside .ts modules) across all TS/TSX files.
    files: ['**/*.{ts,tsx}'],
    plugins: {
      'react-hooks': reactHooks,
      'react-you-might-not-need-an-effect': reactYmne,
    },
    rules: {
      ...hooksConfig.rules,
      ...compilerRules,
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'error',
      ...ymneWarnRules,
    },
  },
  {
    files: ['**/*.tsx'],
    plugins: {
      'jsx-a11y': jsxA11y,
    },
    rules: {
      ...jsxA11y.flatConfigs.recommended.rules,
      // Focusable scroll regions and resizable separators are the WAI-ARIA pattern for WCAG 2.1.1
      // keyboard access, so tabIndex on those roles is intentional.
      'jsx-a11y/no-noninteractive-tabindex': [
        'error',
        { roles: ['region', 'separator'], tags: [] },
      ],
    },
  },
  {
    // Test suites and Playwright scripts intentionally await/fire node:test promises and settle waits.
    files: ['**/test/**/*.{ts,tsx}', 'scripts/**/*.{ts,mts,mjs,js}'],
    rules: {
      '@typescript-eslint/no-floating-promises': 'off',
      'sonarjs/no-fixed-wait-in-tests': 'off',
    },
  },
  {
    // Token generators and build scripts are build-time Node code, not UI.
    files: ['scripts/**/*.ts', 'packages/*/scripts/**/*.mjs', 'packages/core/src/generate-tokens.ts'],
    rules: {
      'no-console': 'off',
    },
  },
);
