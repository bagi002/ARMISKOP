import test from 'node:test';
import assert from 'node:assert/strict';
import { planAppointments, resolveCabinetCandidatePool } from '../../../shared/government/index.js';

test('resolveCabinetCandidatePool koristi lokalne kad postoje', () => {
  const pool = resolveCabinetCandidatePool({
    engineers: [
      { id: 1, workStateId: 10, level: 2, nationalityId: 1 },
      { id: 2, workStateId: 20, level: 9, nationalityId: 1 }
    ],
    localWorkIds: new Set([10]),
    peerWorkIds: new Set([20, 30]),
    titularNationalityId: 1
  });
  assert.equal(pool.source, 'local');
  assert.deepEqual(pool.candidates.map((e) => e.id), [1]);
  assert.deepEqual(pool.fallbackCandidates.map((e) => e.id), [2]);
});

test('resolveCabinetCandidatePool ide u konfederaciju i preferira titularnu nacionalnost', () => {
  const pool = resolveCabinetCandidatePool({
    engineers: [
      { id: 1, workStateId: 20, level: 5, nationalityId: 99 },
      { id: 2, workStateId: 20, level: 4, nationalityId: 7 },
      { id: 3, workStateId: 20, level: 8, nationalityId: 7 }
    ],
    localWorkIds: new Set([10]),
    peerWorkIds: new Set([20]),
    governmentIds: new Set(),
    titularNationalityId: 7
  });
  assert.equal(pool.source, 'confederation');
  assert.deepEqual(pool.candidates.map((e) => e.id), [3, 2, 1]);
});

test('planAppointments popunjava prazna mjesta iz rezervne konfederacije', () => {
  const plan = planAppointments({
    posts: [],
    candidates: [],
    fallbackCandidates: [
      { id: 11, name: 'Ana', perkKey: 'industrialist', perkXp: 0, level: 5 },
      { id: 12, name: 'Boris', perkKey: 'scholar', perkXp: 0, level: 4 }
    ],
    turnNumber: 3
  }, { fillEmpty: true, replaceBetter: false, minGainPercent: 25, minTurnsInPost: 4 });
  assert.ok(plan.actions.length >= 1);
  assert.ok(plan.notes.some((note) => note.includes('Rezerva konfederacije')));
  assert.ok(plan.actions.every((action) => action.reason.includes('iz konfederacije')));
});
