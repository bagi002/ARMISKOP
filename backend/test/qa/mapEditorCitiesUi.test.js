import assert from 'node:assert/strict';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

const ui = await import('../../../frontend/src/utils/simulationCreationCitiesUi.js');
const draft = await import('../../../frontend/src/utils/mapNationalityDraftUi.js');
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../frontend/src');

// REQ-SW-710: editor dodaje gradove preko broja po povrsini i cuva istorijsku velicinu grada.
const entries = [{ key: 's0', km2: 10000, name: 'Sever' }];

test('editor: dodavanje i uklanjanje dodatnog grada', () => {
  let names = {};
  let plans = ui.buildCreationCityPlans(entries, null, names);
  assert.equal(plans[0].cities.length, plans[0].areaCount);
  names = ui.addCityNameDraft(names, plans[0], plans);
  plans = ui.buildCreationCityPlans(entries, null, names);
  assert.equal(plans[0].cities.length, plans[0].areaCount + 1);
  assert.equal(plans[0].cities.at(-1).name, `Sever grad ${plans[0].areaCount + 1}`);
  assert.equal(ui.canRemoveLastCity(plans[0]), true);
  const removed = ui.removeLastCityDraft(names, { s0: [1, 2, 3] }, plans[0]);
  assert.equal(ui.buildCreationCityPlans(entries, null, removed.cityNames)[0].cities.length, plans[0].areaCount);
  assert.equal(removed.cityCells.s0.length, plans[0].areaCount);
});

test('editor: istorijska velicina grada mijenja raspodjelu u pregledu', () => {
  let slots = draft.setCityPopulation({}, 's0:1', '500000');
  slots = draft.setCityPopulation(slots, 's0:0', '100000');
  assert.deepEqual(draft.slotsToCityWeights(slots), { s0: [100000, 500000] });
  const plan = ui.buildCreationCityPlans(entries, null, { s0: ['A', 'B'] }, draft.slotsToCityWeights(slots))[0];
  assert.ok(plan.cities[1].population > plan.cities[0].population);
  assert.deepEqual(draft.setCityPopulation(slots, 's0:1', ''), { 's0:0': { population: 100000 } });
  assert.equal(draft.isNationalityUsed(slots, 'srb'), false);
});

test('korak Gradovi prikazuje "Dodaj grad" samo uz akciju dodavanja', () => {
  const plans = ui.buildCreationCityPlans(entries, null, {});
  const Step = loadFrontendModule(path.join(SRC, 'components/CreateSimulationCitiesStep.jsx')).default;
  const props = {
    plans, cityNames: {}, cityMarkers: [], editor: { state: { colors: {} }, result: null },
    onCityNameChange: () => {}, onCityMove: () => {}, onCityPositionReset: () => {}, onAllCityPositionsReset: () => {}
  };
  assert.doesNotMatch(renderInRouter(React.createElement(Step, props)), /Dodaj grad/);
  assert.match(renderInRouter(React.createElement(Step, { ...props, onCityAdd: () => {}, onCityRemove: () => {} })), /Dodaj grad/);
});
