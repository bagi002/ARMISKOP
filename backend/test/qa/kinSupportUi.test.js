import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

const component = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/components/kin/${name}.jsx`, import.meta.url))).default;
const RECORD = {
  budgets: { foreign: 100000, infrastructure: 90000 }, infrastructureFactor: 1, birthMultiplier: 3, maxPointsPerAction: 100,
  minFund: 10000, majorityPercent: 50, movements: [], activeMovement: null, foundBlocker: null, uprisingBlocker: null,
  targets: [{ stateId: 2, name: 'Sever', color: null, thresholdPercent: 50, cost: 20000, cities: [{ id: 5, name: 'Brdo', population: 30000, sharePercent: 60 }] }],
  cities: [{ id: 5, name: 'Brdo', stateName: 'Sever', population: 30000, sharePercent: 60, birthPercent: 40 }]
};
const FORM = { name: 'Vlada', setName: () => {}, control: 'ai', setControl: () => {} };
const render = (name, record = RECORD) => renderInRouter(React.createElement(component(name), {
  simulationId: 1, stateId: 1, record, form: FORM, busy: false
}));

// REQ-SW-708: kartica je odmah otvorena (bez dugmeta), osnivanje u tri koraka sa izborom ko vodi (REQ-SW-706).
test('panel Sunarodnici prikazuje osnivanje, ustanak i 3x ulaganje', () => {
  const card = render('KinSupportCard');
  assert.doesNotMatch(card, /Pomozi sunarodnicima/);
  assert.match(card, /Učitavanje sunarodnika/);
  const hosts = [{ stateId: 2, name: 'Sever', kinPopulation: 18000, cities: [{ id: 5, name: 'Brdo', population: 30000, kinPopulation: 18000, sharePercent: 60 }] }];
  const founding = render('KinMovementSection', { ...RECORD, hosts, sponsorHasPlayer: true });
  assert.match(founding, /Država dijaspore/);
  assert.match(founding, /Osnuj vladu u egzilu/);
  assert.match(founding, /Vodi je njena vlada/);
  assert.match(founding, /Ja prelazim na nju/);
  assert.doesNotMatch(render('KinMovementSection', { ...RECORD, hosts }), /Ja prelazim na nju/, 'GM/AI sponzor nema prelazak');
  const funded = render('KinMovementSection', {
    ...RECORD, foundBlocker: 'Vec finansiras.',
    movements: [{ id: 9, name: 'Egzil', isExile: true, budget: 5, hostName: 'Sever', controlledBy: 'ai' }]
  });
  assert.match(funded, /Uplati/);
  assert.match(funded, /Jurisdikcija: Sever/);
  assert.match(funded, /Vodi njena vlada/);
  assert.doesNotMatch(funded, /Osnuj vladu u egzilu/);
  assert.match(render('KinUprisingSection'), /Finansiraj ustanak/);
  assert.match(render('KinBirthSection'), /3x skuplje/);
});
