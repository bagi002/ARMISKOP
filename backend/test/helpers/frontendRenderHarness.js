import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

// Renderovanje frontend komponenti u testu (bez bundla, servera i pokretanja aplikacije): JSX se prevodi
// esbuild-om u CommonJS, relativni uvozi se razrjesavaju rucno (i folder -> index.js), paketi iz frontend/node_modules.
const requireFrontend = createRequire(new URL('../../../frontend/package.json', import.meta.url));
const React = requireFrontend('react');
const { renderToStaticMarkup } = requireFrontend('react-dom/server');
const { StaticRouter } = requireFrontend('react-router-dom/server');
const { transformSync } = requireFrontend('esbuild');
const cache = new Map();

function loadFrontendModule(filename) {
  const absolute = path.resolve(filename);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const module = { exports: {} };
  cache.set(absolute, module);
  const source = fs.readFileSync(absolute, 'utf8');
  const code = transformSync(source, {
    loader: absolute.endsWith('.json') ? 'json' : absolute.endsWith('.jsx') ? 'jsx' : 'js', format: 'cjs', jsx: 'automatic', define: { 'import.meta.env': '{}', 'import.meta.url': '"file:///frontend/src/modul.js"' }
  }).code;
  const localRequire = (specifier) => {
    if (!specifier.startsWith('.')) return requireFrontend(specifier);
    const resolved = path.resolve(path.dirname(absolute), specifier);
    const file = [`${resolved}.jsx`, `${resolved}.js`, path.join(resolved, 'index.js'), resolved]
      .find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    if (!file) throw new Error(`Nije pronadjen uvoz ${specifier} iz ${absolute}`);
    return loadFrontendModule(file);
  };
  new Function('require', 'module', 'exports', code)(localRequire, module, module.exports);
  return module.exports;
}

function renderInRouter(element, location = '/') {
  return renderToStaticMarkup(React.createElement(StaticRouter, { location }, element));
}

export { React, loadFrontendModule, renderInRouter, requireFrontend };
