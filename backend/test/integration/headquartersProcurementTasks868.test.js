import assert from 'node:assert/strict';
import test from 'node:test';
import { buildTaskRegisters, countAwaiting } from '../../../frontend/src/utils/headquartersTasksUi.js';
import { emptyCommandSummary } from '../../src/services/multiplayer/commandSummaryService.js';
import { JUG, build, task } from '../helpers/turnTaskFixtures.js';

const offer = (id, urgency, title, deadlineTurn) => task(`negotiation:${id}`, 'negotiation', urgency, title, JUG, { type: 'negotiation', id }, { deadlineTurn, detail: '462.656 EUR · Zastava' });
const SUMMARY = {
  counts: { procurementNegotiations: 2 },
  tasks: { turnNumber: 27, items: [offer(31, 'now', 'Ponuda: M163 VADS, 25 kom', 27), offer(32, 'waiting', 'Ponuda: BOV, 10 kom', 29)], failedSources: [] }
};

test('emptyCommandSummary uključuje prazne pregovore o nabavci (#868)', () => {
  const empty = emptyCommandSummary(null);
  assert.deepEqual([empty.procurementNegotiations, empty.tasks.items], [[], []]);
  assert.equal(empty.counts.procurementNegotiations, 0);
});

test('otvorena ponuda u Nabavci ulazi u „Za ovaj potez“, sa rokom i vezom (#868)', () => {
  const [now, waiting] = build(SUMMARY);
  assert.equal(countAwaiting([now, waiting]), 2);
  const [row] = now.items;
  assert.deepEqual([row.title, row.label, row.deadline, row.urgent, row.info], ['Ponuda: M163 VADS, 25 kom', 'Otvori ponudu', 27, true, false]);
  assert.equal(row.to, '/simulations/7/market?state=5&tab=negotiations&negotiation=31');
  assert.deepEqual([waiting.items[0].deadline, waiting.items[0].urgent], [29, false]);
});

test('uz spisak ostaje i veza ka kartici Pregovori sa brojem ponuda (#868)', () => {
  assert.deepEqual(buildTaskRegisters(SUMMARY, 7).map((entry) => [entry.label, entry.count, entry.to]), [['Ponude u Nabavci', 2, '/simulations/7/market?tab=negotiations']]);
});
