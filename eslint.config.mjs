import js from '@eslint/js';
import globals from 'globals';

export default [
  { ignores: ['coverage/', 'dist/'] },
  js.configs.recommended,
  {
    languageOptions: { globals: globals.node },
  },
  {
    files: ['**/*.js'],
    languageOptions: { sourceType: 'commonjs' },
  },
  {
    files: ['site/**/*.js'],
    languageOptions: { sourceType: 'script', globals: globals.browser },
  },
];
