import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeMapScenario } from '../../../shared/game/mapScenario.js';
import { nextRightsDemandPulse } from '../../../shared/confederation/rightsDemandPolicy.js';

// REQ-SW-646: scenario.unMembers + kalendar sljedeceg zahtjeva.

test('normalizeMapScenario prima unMembers', () => {
  const { scenario, error } = normalizeMapScenario({
    armies: { BiH: [] },
    unMembers: ['BiH', 'Hrvatska']
  }, ['BiH', 'Hrvatska', 'Srbija']);
  assert.equal(error, undefined);
  assert.deepEqual(scenario.unMembers, ['BiH', 'Hrvatska']);
});

test('normalizeMapScenario odbija nepoznatu UN clanicu', () => {
  const result = normalizeMapScenario({ unMembers: ['XYZ'] }, ['BiH']);
  assert.match(result.error, /ne postoji/);
});

test('nextRightsDemandPulse: januar svake godine poslije starta (REQ-SW-851)', () => {
  assert.deepEqual(
    nextRightsDemandPulse({ startYear: 1997, currentYear: 1997, currentMonth: 6 }),
    { year: 1998, month: 1 }
  );
  assert.deepEqual(
    nextRightsDemandPulse({ startYear: 1997, currentYear: 1999, currentMonth: 1 }),
    { year: 1999, month: 1 }
  );
});
