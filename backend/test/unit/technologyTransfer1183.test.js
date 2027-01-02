import assert from 'node:assert/strict';
import test from 'node:test';
import {
  advanceTechnology, decayDeparturePoints, planTechnologyTransfer, resolvePointsForProgress, resolveTechnologyLevel,
  resolveTechnologyProgress
} from '../../../shared/science/index.js';
import { planMembershipRepatriation } from '../../../shared/education/engineerRepatriationPolicy.js';

const [K, A, B] = [1, 2, 3];
const POPULATION = Object.freeze({ [K]: 0, [A]: 10800000, [B]: 7200000 });
const state = (stateId, previousOwner, owner, extra = {}) => ({
  stateId, previousOwner, owner, previousPopulation: POPULATION[stateId] ?? 0, population: POPULATION[stateId] ?? 0,
  wasStateless: false, originOwner: null, ...extra
});
const tech = (entries) => new Map(entries.map(([ownerId, progress, population]) => {
  const points = resolvePointsForProgress(progress, population);
  return [ownerId, { industry: { points, level: resolveTechnologyLevel(points, population) } }];
}));
const progress = (writes, ownerId, population) => resolveTechnologyProgress(writes.get(ownerId).industry.points, population);
const close = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-6, `${actual} != ${expected}`);
const whole = POPULATION[A] + POPULATION[B];

test('napredak i poeni su inverzni, i iznad mekog plafona', () => {
  for (const value of [0, 0.5, 3.25, 8, 11.75]) close(resolveTechnologyProgress(resolvePointsForProgress(value, 900000), 900000), value);
});

test('izlazak: članica i konfederacija zadržavaju isti nivo, a manja članica ne dobija viši', () => {
  const technology = tech([[K, 5.5, whole]]);
  const { writes } = planTechnologyTransfer({ states: [state(K, K, K), state(A, K, K), state(B, K, B)], technology });
  close(progress(writes, B, POPULATION[B]), 5.5);
  close(progress(writes, K, POPULATION[A]), 5.5);
  assert.equal(writes.get(B).industry.level, 5);
  assert.equal(writes.get(B).medicine, undefined);
  assert.ok(writes.get(B).industry.points < technology.get(K).industry.points, 'poeni su izračunati iznova');
  assert.equal(resolveTechnologyLevel(technology.get(K).industry.points, POPULATION[B]) > 5, true, 'isti poeni bi dali viši nivo');
});

test('raspad: svaka bivša članica nosi isti nivo, i ona koja je nasljednica', () => {
  const states = [
    state(K, K, K, { population: 0 }), state(A, K, A), state(B, K, B)
  ];
  const { writes } = planTechnologyTransfer({ states, technology: tech([[K, 6.25, whole]]) });
  close(progress(writes, A, POPULATION[A]), 6.25);
  close(progress(writes, B, POPULATION[B]), 6.25);
  assert.equal(writes.has(K), false);
});

test('ulazak: prosjek po stanovništvu, ali nikad niže od konfederacije', () => {
  const states = [state(K, K, K), state(A, K, K), state(B, B, K)];
  const stronger = planTechnologyTransfer({ states, technology: tech([[K, 3, POPULATION[A]], [B, 6, POPULATION[B]]]) }).writes;
  close(progress(stronger, K, whole), (3 * POPULATION[A] + 6 * POPULATION[B]) / whole);
  const weaker = planTechnologyTransfer({ states, technology: tech([[K, 6, POPULATION[A]], [B, 2, POPULATION[B]]]) }).writes;
  close(progress(weaker, K, whole), 6);
});

test('obnovljena ili ustanička država kreće sa nivoom države od koje se odvojila', () => {
  const rebels = state(B, B, B, { previousPopulation: 0, wasStateless: true, originOwner: A });
  const { writes } = planTechnologyTransfer({
    states: [state(A, A, A), rebels], technology: tech([[A, 4.5, POPULATION[A]]])
  });
  close(progress(writes, B, POPULATION[B]), 4.5);
  assert.equal(writes.has(A), false);
});

// Brzi izlazak i povratak (REQ-SW-1683). SFRJ od 18.000.000 sa nivoom industrije 5; članica od 7.200.000 (40 %),
// bez ijednog istraživača (najgori slučaj za konfederaciju, jer njoj istraživanje na manjem broju stanovnika vrijedi
// više) i sa srazmjernim dijelom istraživača.
function roundTrip({ turns, memberShare }) {
  const research = 0.011 * resolvePointsForProgress(5, whole);
  const states = [state(K, K, K), state(A, K, K), state(B, K, B)];
  const start = tech([[K, 5, whole]]);
  const exit = planTechnologyTransfer({ states, technology: start });
  let stayed = start.get(K).industry.points;
  let confederation = exit.writes.get(K).industry.points;
  let member = exit.writes.get(B).industry.points;
  for (let turn = 0; turn < turns; turn += 1) {
    stayed = advanceTechnology({ points: stayed, research, population: whole }).points;
    confederation = advanceTechnology({ points: confederation, research: research * (1 - memberShare), population: POPULATION[A] }).points;
    member = advanceTechnology({ points: member, research: research * memberShare, population: POPULATION[B] }).points;
  }
  const returning = Object.fromEntries(exit.departures.map((entry) => [entry.branch, decayDeparturePoints(entry.points, turns)]));
  const back = planTechnologyTransfer({
    states: [state(K, K, K), state(A, K, K), state(B, B, K, { returning })],
    technology: new Map([[K, { industry: { points: confederation, level: 0 } }], [B, { industry: { points: member, level: 0 } }]])
  });
  return {
    stayed: resolveTechnologyProgress(stayed, whole),
    returned: progress(back.writes, K, whole),
    member: resolveTechnologyProgress(member, POPULATION[B])
  };
}

test('brzi izlazak i povratak ne daje dobit ni članici ni konfederaciji', () => {
  const rows = [];
  for (const turns of [0, 1, 4, 8, 24]) {
    for (const memberShare of [0, 0.4]) {
      const result = roundTrip({ turns, memberShare });
      rows.push(`${turns} poteza, udio istraživača ${memberShare}: ostala ${result.stayed.toFixed(3)}, vratila se ${result.returned.toFixed(3)}, članica van ${result.member.toFixed(3)}`);
      assert.ok(result.returned <= result.stayed + 1e-9, rows.at(-1));
    }
  }
  close(roundTrip({ turns: 0, memberShare: 0 }).returned, 5);
  console.log(rows.join('\n'));
});

test('vraćaju se kući samo oni koje je na rad van države dovelo zajedničko tržište', () => {
  const engineer = (id, homeStateId, workStateId, extra = {}) => ({ id, homeStateId, workStateId, career: [], factoryId: null, ...extra });
  const engineers = [
    engineer(1, B, A, { workplaceType: 'science', workplaceId: 7 }),
    engineer(2, A, B, { workplaceType: 'development', workplaceId: 3 }),
    engineer(3, B, B, { factoryId: 4 }),
    // Iseljenik iz strane države ostaje tamo gdje je.
    engineer(4, 9, A, { factoryId: 5 })
  ];
  const moves = planMembershipRepatriation(engineers, {
    previousScopeOf: (id) => (id === A || id === B ? K : id),
    scopeOf: (id) => (id === A ? K : id),
    turnNumber: 3
  });
  assert.deepEqual(moves.map((move) => [move.engineerId, move.toStateId]), [[1, B], [2, A]]);
  for (const { engineer: moved } of moves) {
    assert.deepEqual([moved.factoryId, moved.workplaceType, moved.workplaceId], [null, null, null]);
  }
});
