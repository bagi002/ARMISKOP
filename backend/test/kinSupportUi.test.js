import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from './frontendRenderHarness.js';

const component = (name) => loadFrontendModule(fileURLToPath(new URL(`../../frontend/src/components/kin/${name}.jsx`, import.meta.url))).default;
const RECORD = {
  budgets: { foreign: 100000, infrastructure: 90000 }, infrastructureFactor: 1, birthMultiplier: 3, maxPointsPerAction: 100,
  minFund: 10000, majorityPercent: 50, movements: [], activeMovement: null, foundBlocker: null, uprisingBlocker: null,
  targets: [{ stateId: 2, name: 'Sever', color: null, thresholdPercent: 50, cost: 20000, cities: [{ id: 5, name: 'Brdo', population: 30000, sharePercent: 60 }] }],
  cities: [{ id: 5, name: 'Brdo', stateName: 'Sever', population: 30000, sharePercent: 60, birthPercent: 40 }]
};
const render = (name, record = RECORD) => renderInRouter(React.createElement(component(name), {
  simulationId: 1, stateId: 1, record, name: 'Vlada', busy: false
}));

test('panel Sunarodnici prikazuje osnivanje, ustanak i 3x ulaganje', () => {
  assert.match(render('KinSupportCard'), /Pomozi sunarodnicima/);
  assert.match(render('KinMovementSection'), /Osnuj i finansiraj/);
  const funded = render('KinMovementSection', { ...RECORD, foundBlocker: 'Vec finansiras.', movements: [{ id: 9, name: 'Egzil', isExile: true, budget: 5 }] });
  assert.match(funded, /Uplati/);
  assert.doesNotMatch(funded, /Osnuj i finansiraj/);
  assert.match(render('KinUprisingSection'), /Finansiraj ustanak/);
  assert.match(render('KinBirthSection'), /3x skuplje/);
});
