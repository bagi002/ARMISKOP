import assert from 'node:assert/strict';
import test from 'node:test';
import { buildHeadquartersDecisions } from '../../frontend/src/utils/headquartersDecisionUi.js';
import { buildTaskGroups, countAwaiting } from '../../frontend/src/utils/headquartersTasksUi.js';
import { emptyCommandSummary } from '../src/services/multiplayer/commandSummaryService.js';

const NEGOTIATIONS = [
  { id: 31, stateId: 5, stateName: 'FNR Jugoslavija', companyName: 'Zastava', productName: 'M163 VADS', quantity: 25, origin: 'gm', expiresTurn: 27 },
  { id: 32, stateId: 5, stateName: 'FNR Jugoslavija', companyName: 'FAP', productName: 'BOV', quantity: 10, origin: 'proactive', expiresTurn: 29 }
];

test('emptyCommandSummary uključuje prazne pregovore o nabavci (#868)', () => {
  const empty = emptyCommandSummary(null);
  assert.deepEqual(empty.procurementNegotiations, []);
  assert.equal(empty.counts.procurementNegotiations, 0);
});

test('otvorena ponuda u Nabavci ulazi u „Za ovaj potez“, sa rokom i vezom (#868)', () => {
  const summary = { counts: { procurementNegotiations: 2 }, procurementNegotiations: NEGOTIATIONS };
  const groups = buildTaskGroups({ summary, ownedIds: [5], playerId: 1, simulationId: 7 });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].key, 'procurement');
  assert.equal(groups[0].count, 2);
  assert.equal(countAwaiting(groups), 2);
  assert.equal(groups[0].items[0].deadline, 27);
  assert.equal(groups[0].items[0].meta, 'rok: potez 27');
  assert.equal(groups[0].items[0].to, '/simulations/7/market?state=5&tab=negotiations&negotiation=31');
  assert.match(groups[0].items[0].title, /M163 VADS.*25 kom.*Zastava/);
});

test('ponuda koja ističe u tekućem potezu je označena kao hitna na Središtu (#868)', () => {
  const summary = { counts: { procurementNegotiations: 2 }, procurementNegotiations: NEGOTIATIONS };
  const groups = buildTaskGroups({ summary, ownedIds: [5], playerId: 1, simulationId: 7 });
  const rows = buildHeadquartersDecisions(groups, 27, { simulationId: 7, search: '' });
  assert.equal(rows[0].key, 'procurement-31');
  assert.equal(rows[0].urgent, true);
  assert.equal(rows[0].info, false);
  assert.equal(rows[0].symbol, 'industrija');
  assert.equal(rows[0].label, 'Otvori pregovor');
  assert.match(rows[0].to, /\/simulations\/7\/market\?state=5&tab=negotiations&negotiation=31/);
});

test('bez spiska pregovora ostaje broj i veza ka kartici Pregovori (#868)', () => {
  const summary = { counts: { procurementNegotiations: 1 } };
  const groups = buildTaskGroups({ summary, ownedIds: [5], playerId: 1, simulationId: 7 });
  assert.equal(groups.length, 1);
  assert.equal(groups[0].key, 'procurement');
  assert.equal(groups[0].count, 1);
  assert.equal(groups[0].to, '/simulations/7/market?tab=negotiations');
  assert.equal(countAwaiting(groups), 1);
});
