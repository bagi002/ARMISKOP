import assert from 'node:assert/strict';
import test from 'node:test';
import { buildStateStatisticsExtras } from '../../src/models/simulationStatisticsExtrasModel.js';
import { METRIC_GROUPS, metricsOfGroup } from '../../../frontend/src/utils/statisticsExtraMetrics.js';
import { STATE_METRICS } from '../../../frontend/src/utils/statisticsUi.js';

// Dodatni pokazatelji statistike (REQ-SW-510).
test('nezaposlenost, fabrike, univerziteti, infrastruktura i vojnici po drzavi i konfederaciji', () => {
  const extras = buildStateStatisticsExtras({
    stateIds: [1, 2, 9],
    cities: [{ id: 10, stateId: 1, infrastructure: 40 }, { id: 11, stateId: 1, infrastructure: 100 }, { id: 20, stateId: 2, infrastructure: 50 }],
    employment: [{ employed: 600, unemployed: 400 }, { employed: 1000, unemployed: 0 }, { employed: 500, unemployed: 500 }],
    factoryCounts: new Map([[10, 2], [11, 1], [20, 1]]),
    universityCounts: new Map([[11, 1]]),
    soldiersByState: new Map([[1, 300], [9, 1000]]),
    memberships: [{ confederation_state_id: 9, member_state_id: 1 }, { confederation_state_id: 9, member_state_id: 2 }]
  });
  const first = extras.get(1);
  assert.equal(first.unemploymentPercent, 20);
  assert.equal(first.factoryCount, 3);
  assert.equal(first.universityCount, 1);
  assert.equal(first.infrastructureAvg, 70);
  assert.equal(first.soldiers, 300);
  const confederation = extras.get(9);
  assert.equal(confederation.unemploymentPercent, 30);
  assert.equal(confederation.factoryCount, 4);
  assert.equal(confederation.soldiers, 1300);
});

test('svaki pokazatelj ima grupu, a grupe pokrivaju sve pokazatelje', () => {
  assert.ok(STATE_METRICS.every((metric) => METRIC_GROUPS.some((group) => group.key === metric.group)));
  const grouped = METRIC_GROUPS.filter((group) => group.key !== 'all').flatMap((group) => metricsOfGroup(STATE_METRICS, group.key));
  assert.equal(grouped.length, STATE_METRICS.length);
});
