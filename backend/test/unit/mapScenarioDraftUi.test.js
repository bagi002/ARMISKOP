import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addArmy,
  emptyScenario,
  listScenarioTargets,
  removeArmy,
  renameScenarioStateKey,
  resolveArmyMode,
  setArmyMode,
  syncScenarioToStates,
  updateArmyField
} from '../../../frontend/src/utils/mapScenarioDraftUi.js';

// REQ-SW-607: nacrt scenarija u editoru mapa.

const states = [
  { name: 'Alfa', type: 'standard' },
  {
    name: 'Unija',
    type: 'confederation',
    memberStates: [
      { name: 'Sjever', contributionPercent: '10' },
      { name: 'Jug', contributionPercent: '20' },
      { name: '' }
    ]
  }
];

test('ciljevi scenarija: drzave, konfederacija i clanice', () => {
  assert.deepEqual(listScenarioTargets(states).map((entry) => entry.name), ['Alfa', 'Unija', 'Sjever', 'Jug']);
});

test('rezimi vojski: default, bez vojske i zadate vojske', () => {
  let scenario = emptyScenario();
  assert.equal(resolveArmyMode(scenario, 'Alfa'), 'default');
  scenario = setArmyMode(scenario, 'Alfa', 'none');
  assert.equal(resolveArmyMode(scenario, 'Alfa'), 'none');
  assert.deepEqual(scenario.armies.Alfa, []);
  scenario = setArmyMode(scenario, 'Alfa', 'custom');
  assert.equal(resolveArmyMode(scenario, 'Alfa'), 'custom');
  assert.equal(scenario.armies.Alfa[0].name, 'Vojska Alfa');
  scenario = addArmy(scenario, 'Alfa');
  scenario = updateArmyField(scenario, 'Alfa', 1, 'name', '2. korpus');
  scenario = updateArmyField(scenario, 'Alfa', 1, 'budgetSharePercent', 40);
  assert.deepEqual(scenario.armies.Alfa[1], { name: '2. korpus', budgetSharePercent: 40 });
  scenario = removeArmy(scenario, 'Alfa', 0);
  assert.equal(scenario.armies.Alfa.length, 1);
  scenario = setArmyMode(scenario, 'Alfa', 'default');
  assert.equal(resolveArmyMode(scenario, 'Alfa'), 'default');
});

test('preimenovanje i brisanje drzave uskladjuju scenario', () => {
  let scenario = setArmyMode(emptyScenario(), 'Alfa', 'none');
  scenario = setArmyMode(scenario, 'Sjever', 'custom');
  scenario = renameScenarioStateKey(scenario, 'Alfa', 'Beta');
  assert.equal(resolveArmyMode(scenario, 'Beta'), 'none');
  assert.equal(resolveArmyMode(scenario, 'Alfa'), 'default');
  const synced = syncScenarioToStates(scenario, [{ name: 'Beta', type: 'standard' }]);
  assert.deepEqual(Object.keys(synced.armies), ['Beta']);
});
