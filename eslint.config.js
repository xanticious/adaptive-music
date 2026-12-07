import eslint from '@eslint/js'
import tsParser from '@typescript-eslint/parser'
import reactHooks from 'eslint-plugin-react-hooks'
import globals from 'globals'
import { noCodeCommentsPlugin } from './scripts/eslint-plugin-no-code-comments.mjs'

const editorPlayerRestrictedReact = {
  files: ['src/editor/**/*.{ts,tsx}', 'src/player/**/*.{ts,tsx}'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths: [
          {
            name: 'react',
            importNames: ['useState', 'useReducer'],
            message:
              'Editor and player UI use XState snapshots; do not use useState or useReducer.',
          },
        ],
      },
    ],
  },
}

const modelIsolation = {
  files: ['src/model/**/*.ts'],
  rules: {
    'no-restricted-imports': [
      'error',
      {
        paths: [
          { name: 'react', message: 'src/model must stay free of React.' },
          { name: 'react-dom', message: 'src/model must stay free of React.' },
          { name: 'tone', message: 'src/model must stay free of Tone.' },
          { name: 'xstate', message: 'src/model must stay free of XState.' },
        ],
        patterns: [
          {
            group: ['**/AdaptiveEngine*'],
            message: 'src/model must not import the engine.',
          },
        ],
      },
    ],
  },
}

export default [
  eslint.configs.recommended,
  {
    files: ['src/**/*.{ts,tsx}'],
    languageOptions: {
      parser: tsParser,
      globals: {
        ...globals.browser,
      },
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: { jsx: true },
      },
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      ...reactHooks.configs.recommended.rules,
      'no-unused-vars': 'off',
    },
  },
  {
    files: ['src/**/*.{ts,tsx}'],
    plugins: {
      'no-code-comments': noCodeCommentsPlugin,
    },
    rules: {
      'no-code-comments/disallow': 'error',
    },
  },
  editorPlayerRestrictedReact,
  modelIsolation,
  {
    files: ['vite.config.ts', 'vitest.config.ts'],
    languageOptions: {
      parser: tsParser,
      globals: globals.node,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
      },
    },
  },
  {
    ignores: ['dist/**', 'node_modules/**', 'proofs/**', '**/*.dfy.gen', 'scripts/**'],
  },
]
