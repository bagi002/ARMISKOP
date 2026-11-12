import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import test from 'node:test';
import { all, buildWarScenario, createStandardBattle, getBattleDetailRecord,
  removeTemporaryDatabase, strongTank, weakTank } from './warBattleTestHarness.js';

// Izolovano renderovanje komponenti u memoriji; bez bundla, servera ili pokretanja aplikacije.
const requireFrontend = createRequire(new URL('../../frontend/package.json', import.meta.url));
const React = requireFrontend('react');
const { renderToStaticMarkup } = requireFrontend('react-dom/server');
const { StaticRouter } = requireFrontend('react-router-dom/server');
const { transformSync } = requireFrontend('esbuild');
const cache = new Map();
function loadComponent(filename) {
  const absolute = path.resolve(filename);
  if (cache.has(absolute)) return cache.get(absolute).exports;
  const module = { exports: {} };
  cache.set(absolute, module);
  const source = fs.readFileSync(absolute, 'utf8');
  // Vite puni import.meta.env; u cjs transformaciji je import.meta prazan, pa ga definisemo.
  const code = transformSync(source, { loader: absolute.endsWith('.jsx') ? 'jsx' : 'js',
    format: 'cjs', jsx: 'automatic', define: { 'import.meta.env': '{}' } }).code;
  const localRequire = (specifier) => {
    if (!specifier.startsWith('.')) return requireFrontend(specifier);
    const resolved = path.resolve(path.dirname(absolute), specifier);
    const file = [resolved, `${resolved}.jsx`, `${resolved}.js`].find((candidate) => fs.existsSync(candidate));
    return loadComponent(file);
  };
  new Function('require', 'module', 'exports', code)(localRequire, module, module.exports);
  return module.exports;
}
const View = loadComponent(fileURLToPath(new URL('../../frontend/src/components/SimulationBattleDetailView.jsx', import.meta.url))).default;
const actions = { setActiveTab() {}, concludeBattle() {}, openReinforcement() {}, openWithdrawal() {} };
function render(detail, activeTab = 'overview') {
  return renderToStaticMarkup(React.createElement(StaticRouter, { location: '/simulations/1/wars/1/battles/1' },
    React.createElement(View, { detail, warForces: [], activeTab, actions, isSaving: false,
      actionError: '', reinforcementSide: null, withdrawalSide: null })));
}

test.after(removeTemporaryDatabase);
test('pregled bitke renderuje stvarni API model, povezane kartice i akcije bez punih tabela', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);
  const [{ id }] = await all('SELECT id FROM simulation_battles ORDER BY id DESC LIMIT 1');
  const detail = await getBattleDetailRecord(scenario.simulationId, scenario.warId, id);
  const html = render(detail);
  assert.match(html, /Stanje pred naredni krug/);
  assert.match(html, /Prodor manevarskih snaga/);
  assert.match(html, /aria-controls="battle-panel-overview"/);
  assert.match(html, /aria-labelledby="battle-tab-overview"/);
  assert.match(html, /Pošalji pojačanje/);
  assert.match(html, /Završetak bitke/);
  assert.doesNotMatch(html, /battle-category-table/);
  const forces = render(detail, 'forces');
  assert.match(forces, /battle-table-scroll/);
  assert.match(forces, /battle-category-table/);
  assert.doesNotMatch(forces, /Stanje pred naredni krug/);
  assert.match(render(detail, 'rounds'), /Nijedan borbeni krug/);
  assert.match(render(detail, 'casualties'), /Gubici/);
  const completed = render({ ...detail, battle: { ...detail.battle, status: 'completed' } });
  assert.doesNotMatch(completed, /Pošalji pojačanje|Stanje pred naredni krug|Završetak bitke/);
});
