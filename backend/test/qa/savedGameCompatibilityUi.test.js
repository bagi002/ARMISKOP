import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { pickContinueSimulation, readLastSimulationId, summarizeContinueState } from '../../../frontend/src/utils/continueSimulationUi.js';
import { readProgress, shouldOfferTutorial } from '../../../frontend/src/tutorial/tutorialProgressUi.js';
import { isMotionReduced } from '../../../frontend/src/utils/motionPreference.js';
import { resolveActiveSection } from '../../../frontend/src/utils/stateSectionsUi.js';
import { resolveEconomyView, resolveLedgerKind } from '../../../frontend/src/utils/stateEconomyViewUi.js';
import { resolveUnSection, resolveUnTab } from '../../../frontend/src/utils/unNavigationUi.js';
import { resolveWarHubTab } from '../../../frontend/src/utils/warHubUi.js';
import { resolveStatisticsPeriod, resolveStatisticsTab } from '../../../frontend/src/utils/statisticsNavigationUi.js';
import { resolveWorldDiplomacyTab } from '../../../frontend/src/utils/worldDiplomacyUi.js';
import { resolveUiVariant } from '../../../frontend/src/utils/uiVariant.js';

// REQ-SW-1131: partija sačuvana prije migracije na Politički atlas otvara se bez greške; stari ključevi
// u localStorage i stari URL parametri padaju na važeće vrijednosti umjesto praznog ili pokvarenog ekrana.
function withStorage(entries, run) {
  const store = new Map(Object.entries(entries));
  const previous = globalThis.localStorage;
  globalThis.localStorage = {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => store.set(key, String(value)),
    removeItem: (key) => store.delete(key)
  };
  try {
    return run(store);
  } finally {
    globalThis.localStorage = previous;
  }
}

test('Nastavi: pokazivač na obrisanu ili GM partiju pada na najnoviju partiju za igru', () => {
  const list = [{ id: 7, mode: 'gm' }, null, { id: 5, mode: 'single_player' }, { id: 3, mode: 'multiplayer' }];
  assert.equal(pickContinueSimulation(list, 99).id, 5);
  assert.equal(pickContinueSimulation(list, 7).id, 5);
  assert.equal(pickContinueSimulation(list, 3).id, 3);
  assert.equal(pickContinueSimulation(null, 3), null);
  assert.deepEqual(summarizeContinueState(list, 3), { simulation: list[3], pausedCount: 1, totalCount: 4 });
});

test('Nastavi: pokvaren zapis posljednje partije se ignoriše', () => {
  for (const raw of ['abc', '-4', '0', '1.5', '']) {
    withStorage({ 'armiskop:last-simulation-id': raw }, () => assert.equal(readLastSimulationId(), null));
  }
  withStorage({ 'armiskop:last-simulation-id': '12' }, () => assert.equal(readLastSimulationId(), 12));
});

test('tutorijal: oštećen zapis ili nepoznat status nudi tutorijal kao za novu partiju', () => {
  const key = 'armiskop:tutorial:v1:4';
  for (const raw of ['{nije json', 'null', '[]', '{"status":"zastario"}', '{"stepId":"stari-korak"}']) {
    withStorage({ [key]: raw }, () => {
      assert.equal(readProgress(4), null, raw);
      assert.equal(shouldOfferTutorial(4), true, raw);
    });
  }
  withStorage({ [key]: '{"status":"completed","stepId":null}' }, () => assert.equal(shouldOfferTutorial(4), false));
});

test('kretanje: stari zapis „Smanjeno“ više ne gasi animacije jer opcija ne postoji', () => {
  withStorage({ 'armiskop.motion': 'reduced' }, () => assert.equal(isMotionReduced(), false));
});

test('stari ?tab= i ?view= parametri vode na novu sekciju ili podrazumijevani prikaz', () => {
  const sections = [{ key: 'overview' }, { key: 'people' }, { key: 'economy' }];
  assert.equal(resolveActiveSection('education', sections), 'people');
  assert.equal(resolveActiveSection('nepostojeca', sections), 'overview');
  assert.equal(resolveEconomyView('income'), 'flow');
  assert.equal(resolveLedgerKind(null, 'income'), 'income');
  assert.equal(resolveEconomyView('loans'), 'debts');
  assert.equal(resolveEconomyView('upkeep'), 'obligations');
  assert.equal(resolveEconomyView('contributions'), 'flow');
  assert.equal(resolveEconomyView('contributions', true), 'confederation');
  assert.equal(resolveEconomyView('confederation', true, { memberReadOnly: true }), 'flow');
  assert.equal(resolveUnTab('stari-tab'), 'overview');
  assert.equal(resolveUnSection('overview', 'stara-sekcija', 'fallback'), 'fallback');
  assert.equal(resolveWarHubTab('x'), 'active');
  assert.equal(resolveStatisticsTab('x'), 'states');
  assert.equal(typeof resolveStatisticsPeriod('x'), 'string');
  assert.equal(resolveWorldDiplomacyTab('x'), 'map');
  const armyViews = readFileSync(new URL('../../../frontend/src/utils/armyPageViewsUi.js', import.meta.url), 'utf8');
  assert.match(armyViews, /some\(\(view\) => view\.key === value\) \? value : 'overview'/);
});

test('stari linkovi /economy i /my-state ostaju u ruteru, a varijanta prati putanju', () => {
  const app = readFileSync(new URL('../../../frontend/src/App.jsx', import.meta.url), 'utf8');
  assert.match(app, /path="\/simulations\/:simulationId\/economy" element={<LegacyEconomyRedirect \/>}/);
  assert.match(app, /path="\/simulations\/:simulationId\/my-state" element={<MyStateRedirect \/>}/);
  assert.equal(resolveUiVariant('/simulations/4/economy'), 'atlas');
  assert.equal(resolveUiVariant('/simulations/4/armies/2'), 'stab');
});
