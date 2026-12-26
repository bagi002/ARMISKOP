import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import test from 'node:test';
import { all, buildWarScenario, createStandardBattle, getBattleDetailRecord,
  removeTemporaryDatabase, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';

// Izolovano renderovanje komponenti u memoriji; bez bundla, servera ili pokretanja aplikacije.
const requireFrontend = createRequire(new URL('../../../frontend/package.json', import.meta.url));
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
    // Uvoz foldera (npr. './ui') ide na njegov index.js.
    const file = [`${resolved}.jsx`, `${resolved}.js`, path.join(resolved, 'index.js'), resolved]
      .find((candidate) => fs.existsSync(candidate) && fs.statSync(candidate).isFile());
    return loadComponent(file);
  };
  new Function('require', 'module', 'exports', code)(localRequire, module, module.exports);
  return module.exports;
}
const View = loadComponent(fileURLToPath(new URL('../../../frontend/src/components/SimulationBattleDetailView.jsx', import.meta.url))).default;
const actions = { setActiveTab() {}, concludeBattle() {}, openReinforcement() {}, openWithdrawal() {} };
function render(detail, activeTab = 'overview') {
  return renderToStaticMarkup(React.createElement(StaticRouter, { location: '/simulations/1/wars/1/battles/1' },
    React.createElement(View, { detail, warForces: [], activeTab, actions, isSaving: false,
      actionError: '', reinforcementSide: null, withdrawalSide: null })));
}

test.after(removeTemporaryDatabase);
test('ratna soba bitke (REQ-SW-627) renderuje stvarni API model: zaglavlje, front, odluke, runde, gubici i jedinice', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);
  const [{ id }] = await all('SELECT id FROM simulation_battles ORDER BY id DESC LIMIT 1');
  const detail = await getBattleDetailRecord(scenario.simulationId, scenario.warId, id);
  const html = render(detail);
  for (const text of ['Ratna soba', 'Napadacka', 'VS', 'Odbrambena', 'Teritorija u igri', 'Prva runda još nije odigrana',
    'Linija fronta i odnos snaga', 'Prodor manevarskih snaga', 'Šta mogu uraditi', 'Pojačaj', 'Povuci se', 'Završi bitku', 'Ponudi mir',
    'Nijedna runda još nije odigrana', 'Nema gubitaka']) {
    assert.match(html, new RegExp(text), text);
  }
  assert.match(html, /wars\/\d+\?peace=1/);
  assert.doesNotMatch(html, /panel-card|muted-text|form-message/, 'bez starih klasa');
  assert.equal((html.match(/style="/g) ?? []).length, 1, 'jedini inline stil je politička boja strane u zaglavlju (REQ-SW-958)');
  assert.doesNotMatch(html, /Naoružanje po kategorijama/);
  const forces = render(detail, 'forces');
  assert.match(forces, /Naoružanje po kategorijama: Napadacka/);
  assert.match(forces, /Angažovane jedinice/);
  assert.doesNotMatch(forces, /Šta mogu uraditi/);
  const completed = render({ ...detail, battle: { ...detail.battle, status: 'completed', outcomeLabel: 'Nerijeseno' } });
  assert.doesNotMatch(completed, /Povuci se|Završi bitku|Ponudi mir/);
  assert.match(completed, /samo za čitanje/);
});
