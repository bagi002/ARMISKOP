import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { embassyPath, resolveEmbassySenders, resolveSelectedSender } from '../../../frontend/src/utils/embassyUi.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

const component = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/components/${path}.jsx`, import.meta.url))).default;
const render = (path, props) => renderInRouter(React.createElement(component(path), props));
const forecast = { decay: -2, treaties: 1, occupation: 0, embassies: 3.5, change: 2.5, next: 42.5 };

test('ambasada: gradnja, mjesta i razlog promjene odnosa', () => {
  const record = { level: 0, upgradeCost: 15000, budget: 20000, capacity: 0, multiplier: 1, invested: 0, diplomats: [], candidates: [] };
  assert.match(render('embassy/EmbassyBuilding', { record }), /Izgradi ambasadu/);
  const person = { engineerId: 4, name: 'Ana Anic', level: 2, perkLabel: 'Diplomata', effect: 2.2, isEmployed: true };
  const html = render('embassy/EmbassyDiplomats', { record: { ...record, level: 2, capacity: 2, candidates: [person] } });
  assert.match(html, /Pošalji diplomatu/);
  assert.match(html, /napušta fabriku/);
  assert.match(render('embassy/RelationForecast', { forecast }), /blijedi ka nuli.*-2/);
});

test('kartica Odnosi vodi na ambasadu kod domaćina', () => {
  const html = render('diplomacy/StateRelationsDirectory', {
    simulationId: 1, stateId: 2, treaties: [], canAct: true, busy: false,
    relations: [{ stateId: 3, name: 'Srbija', value: 40, forecast, embassy: { level: 2, diplomats: 1 } }]
  });
  assert.match(html, /Ambasada nv\. 2/);
  assert.match(html, /states\/3\?tab=relations&amp;from=2/);
  assert.equal(embassyPath(1, { hostId: 3, senderId: 2, hasFullPage: false }), '/simulations/1/states/3?from=2');
});

test('pošiljalac je moja država, nikad domaćin', () => {
  const senders = resolveEmbassySenders({ usesSeats: true, ownedStates: [{ id: 3, name: 'C' }, { id: 4, name: 'D' }, { id: 5, name: 'E' }], hostId: 3 });
  assert.deepEqual(senders.map((state) => state.id), [4, 5]);
  assert.equal(resolveSelectedSender(senders, '5').id, 5);
  assert.equal(resolveSelectedSender(senders, null).id, 4);
});

test('domaćin vidi ko ima ambasadu i diplomate', () => {
  const embassy = {
    id: 1, stateId: 3, stateName: 'Srbija', stateColor: null, level: 2, capacity: 2, builtTurn: 4, effect: 2.5,
    diplomats: [{ engineerId: 9, name: 'Ana Anic', level: 2, perkLabel: null, assignedTurn: 5, effect: 2.5 }]
  };
  const html = render('embassy/HostedEmbassiesCard', { simulationId: 1, embassies: [embassy] });
  assert.match(html, /Srbija/);
  assert.match(html, /Ana Anic/);
  assert.match(html, /učinak \+2,5 po potezu/);
  assert.match(render('embassy/HostedEmbassiesCard', { simulationId: 1, embassies: [] }), /Nema stranih ambasada/);
});
