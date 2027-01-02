import js from '@eslint/js';
import globals from 'globals';
import importX from 'eslint-plugin-import-x';
import react from 'eslint-plugin-react';
import reactHooks from 'eslint-plugin-react-hooks';

// Samo pravila koja nalaze stvarne greške; stil koda se ne provjerava (REQ-SW-1465).
export default [
  // repairReintegration253 je jednokratna popravka partije 253 i uvozi funkciju koja je poslije uklonjena.
  { ignores: ['**/node_modules/**', '**/dist/**', 'backend/scripts/repairReintegration253.js'] },
  { linterOptions: { reportUnusedDisableDirectives: 'off' } },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx,mjs}'],
    plugins: { 'import-x': importX, react, 'react-hooks': reactHooks },
    languageOptions: { ecmaVersion: 'latest', sourceType: 'module', parserOptions: { ecmaFeatures: { jsx: true } } },
    settings: { react: { version: '18.3' }, 'import-x/resolver-next': [importX.createNodeResolver({ extensions: ['.js', '.jsx', '.mjs', '.json'] })], 'import-x/extensions': ['.js', '.jsx', '.mjs'] },
    rules: {
      'import-x/named': 'error',
      'no-extra-boolean-cast': 'off',
      'no-useless-escape': 'off',
      'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none', ignoreRestSiblings: true }],
      'react/jsx-no-undef': 'error',
      'react/jsx-uses-vars': 'error',
      'react/no-direct-mutation-state': 'error',
      'react-hooks/rules-of-hooks': 'error'
    }
  },
  { files: ['frontend/src/**'], languageOptions: { globals: globals.browser } },
  { files: ['frontend/src/workers/**'], languageOptions: { globals: globals.worker } },
  { files: ['backend/public/**'], languageOptions: { globals: globals.browser } },
  { files: ['backend/{src,scripts,test}/**', 'ci/**', 'tools/**', 'frontend/scripts/**', 'frontend/*.js'], languageOptions: { globals: globals.node } },
  // QA testovi iscrtavaju ekrane nad lažnim DOM-om, pa uz Node vide i globalne objekte pregledača.
  { files: ['backend/test/{qa,helpers}/**'], languageOptions: { globals: { ...globals.node, ...globals.browser } } }
];
