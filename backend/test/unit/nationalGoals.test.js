import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GOAL_LEAN,
  isGoalCompleted,
  preferDefenseGoalKinds,
  resolveGoalBias
} from '../../../shared/government/nationalGoalPolicy.js';
import { normalizeMapScenario } from '../../../shared/game/mapScenario.js';
import { pickGoalAlliance, pickGrantTarget, pickUltimatumTarget, pickTreatyProposal } from '../../../shared/government/foreignTreatyPolicy.js';
import { getMapTemplate } from '../../src/services/maps/mapCatalogService.js';

test('normalize stateGoals: validacija i max 4', () => {
  const names = ['Srbija', 'Republika Srpska', 'BiH', 'Hrvatska'];
  const ok = normalizeMapScenario({
    stateGoals: {
      Srbija: [
        { kind: 'unify_with', priority: 1, params: { stateName: 'Republika Srpska' } },
        { kind: 'status_quo', priority: 2, params: {} }
      ]
    }
  }, names);
  assert.equal(ok.scenario.stateGoals.Srbija.length, 2);
  assert.equal(ok.scenario.stateGoals.Srbija[0].params.stateName, 'Republika Srpska');

  const bad = normalizeMapScenario({
    stateGoals: { Srbija: [{ kind: 'unify_with', priority: 1, params: { stateName: 'Narnija' } }] }
  }, names);
  assert.match(bad.error, /Narnija/);

  const tooMany = normalizeMapScenario({
    stateGoals: {
      Srbija: [1, 2, 3, 4, 5].map((priority) => ({ kind: 'status_quo', priority, params: {} }))
    }
  }, names);
  assert.match(tooMany.error, /najviše 4/);
});

test('bias: unify_with favorira RS i izbjegava agresiju na BiH', () => {
  const bias = resolveGoalBias([
    { kind: 'unify_with', priority: 1, params: { targetStateId: 10, avoidStateIds: [3] } },
    { kind: 'status_quo', priority: 2, params: {} }
  ]);
  assert.ok(bias.relationScoreBonus(10) > 0);
  assert.ok(bias.avoidAggressionIds.has(3));
  assert.ok(bias.aggressionPenalty(3) > 0);
  assert.equal(preferDefenseGoalKinds(bias, 'attack_state', 3) < 0, true);
  assert.ok(GOAL_LEAN > 0 && GOAL_LEAN <= 0.3);
});

test('bias: ultimatum i grant poštuju favor / avoid', () => {
  const bias = resolveGoalBias([
    { kind: 'unify_with', priority: 1, params: { targetStateId: 10, avoidStateIds: [3] } }
  ]);
  const grant = pickGrantTarget([
    { stateId: 2, relation: 25, points: 100 },
    { stateId: 10, relation: 25, points: 10 }
  ], { minRelation: 20, targetRelation: 80 }, bias);
  assert.equal(grant.stateId, 10);

  const ultimatum = pickUltimatumTarget([
    { stateId: 3, relation: -50, points: 5, sharesBorder: true },
    { stateId: 4, relation: -45, points: 5, sharesBorder: true }
  ], 100, { ultimatumMaxRelation: -20, ultimatumStrengthPercent: 100 }, bias);
  assert.equal(ultimatum.stateId, 4);
});

test('completion detectors', () => {
  assert.equal(isGoalCompleted({ kind: 'independence', params: {} }, { confederationId: null }), true);
  assert.equal(isGoalCompleted({ kind: 'independence', params: {} }, { confederationId: 1 }), false);
  // Teritorijalna pretenzija je trajna (REQ-SW-711): ne zavrsava se ni kad su gradovi drzani.
  assert.equal(isGoalCompleted({
    kind: 'control_cities', params: { cityIds: [1, 2] }
  }, { heldCityIds: new Set([1, 2]) }), false);
  assert.equal(isGoalCompleted({
    kind: 'form_state', params: { formedStateName: 'Herceg Bosna' }
  }, { stateNameKeys: new Set(['herceg bosna']) }), true);
  assert.equal(isGoalCompleted({
    kind: 'form_state', params: { formedStateName: 'Herceg Bosna' }
  }, { stateNameKeys: new Set(['bih']) }), false);
  assert.equal(isGoalCompleted({
    kind: 'alliance_with', params: { targetStateId: 9 }
  }, { alliedStateIds: new Set([9]) }), true);
  assert.equal(isGoalCompleted({ kind: 'status_quo', params: {} }, {}), false);
});

test('treaty pick favors alliance_with target', () => {
  const bias = resolveGoalBias([
    { kind: 'alliance_with', priority: 1, params: { targetStateId: 7 } }
  ]);
  const pick = pickTreatyProposal([
    { stateId: 5, name: 'A', relation: 80, blockedKinds: new Set(), sharesBorder: false, sharedEnemyCount: 0 },
    { stateId: 7, name: 'B', relation: 78, blockedKinds: new Set(), sharesBorder: false, sharedEnemyCount: 0 }
  ], {
    nonAggressionRelation: 20,
    tradeRelation: 30,
    passageRelation: 50,
    allianceRelation: 75,
    acceptMargin: 10
  }, bias);
  assert.equal(pick.stateId, 7);
});

test('REQ-SW-729: alliance_with forsira savez i spusta prag za 5 uz jak favor', () => {
  const bias = resolveGoalBias([{ kind: 'alliance_with', priority: 1, params: { targetStateId: 7 } }]);
  const params = { nonAggressionRelation: 20, tradeRelation: 30, passageRelation: 50, allianceRelation: 75, acceptMargin: 10 };
  const target = (extra = {}) => ({ stateId: 7, name: 'B', relation: 71, blockedKinds: new Set(), ...extra });
  const other = { stateId: 5, name: 'A', relation: 95, blockedKinds: new Set(), sharesBorder: true };
  // Bez cilja bi 71 dalo samo slabiji ugovor, a najbolji kandidat bi bila druga drzava.
  assert.equal(pickTreatyProposal([target()], params).kind, 'non_aggression');
  const pick = pickGoalAlliance([other, target()], params, bias, [7]);
  assert.deepEqual([pick.stateId, pick.kind, pick.needed], [7, 'alliance', 70]);
  assert.equal(pickGoalAlliance([target({ relation: 69 })], params, bias, [7]), null);
  assert.equal(pickGoalAlliance([target({ relation: 71 })], params, null, [7]), null);
  assert.equal(pickGoalAlliance([target({ blockedKinds: new Set(['alliance']) })], params, bias, [7]), null);
  assert.equal(pickGoalAlliance([target({ enemyOfAlly: true })], params, bias, [7]), null);
  assert.equal(pickGoalAlliance([other, target()], params, bias, []), null);
});

test('Balkan 1997/1960 template stateGoals se normalizuju', () => {
  for (const id of ['balkan-1997', 'balkan-1950']) {
    const { template } = getMapTemplate(id);
    assert.ok(template.scenario.stateGoals, id);
    assert.ok(Object.keys(template.scenario.stateGoals).length >= 5, id);
  }
  const rs = getMapTemplate('balkan-1997').template.scenario.stateGoals['Republika Srpska'];
  assert.equal(rs[0].kind, 'independence');
  const srbija = getMapTemplate('balkan-1997').template.scenario.stateGoals.Srbija;
  assert.equal(srbija[0].kind, 'unify_with');
  assert.equal(srbija[0].params.stateName, 'Republika Srpska');
  const hrvatska = getMapTemplate('balkan-1997').template.scenario.stateGoals.Hrvatska;
  assert.equal(hrvatska[0].kind, 'form_state');
  assert.equal(hrvatska[0].params.formedStateName, 'Herceg Bosna');
  assert.equal(hrvatska[0].params.hostStateName, 'BiH');
  assert.deepEqual(hrvatska[0].params.cityNames, ['Mostar']);
});

test('goalSchedule: normalize i aktivni raspon po godini', () => {
  const names = ['NR Hrvatska', 'FNR Jugoslavija', 'NR Srbija'];
  const scheduled = normalizeMapScenario({
    stateGoals: {
      'NR Hrvatska': {
        goals: [{ kind: 'status_quo', priority: 1, params: {} }],
        goalSchedule: [
          { fromYear: 1960, toYear: 1979, goals: [{ kind: 'status_quo', priority: 1, params: {} }] },
          {
            fromYear: 1980, toYear: 1989,
            goals: [
              { kind: 'independence', priority: 1, params: { confederationName: 'FNR Jugoslavija' } },
              { kind: 'status_quo', priority: 2, params: {} }
            ]
          },
          { fromYear: 1990, goals: [{ kind: 'independence', priority: 1, params: { confederationName: 'FNR Jugoslavija' } }] }
        ]
      }
    }
  }, names, { startYear: 1960 });
  const hr = scheduled.scenario.stateGoals['NR Hrvatska'];
  assert.equal(hr.goals[0].kind, 'status_quo');
  assert.equal(hr.goalSchedule.length, 3);
  assert.equal(hr.goalSchedule[1].fromYear, 1980);
  assert.equal(hr.goalSchedule[1].goals[0].kind, 'independence');

  const at1980 = normalizeMapScenario({
    stateGoals: {
      'NR Hrvatska': {
        goalSchedule: [
          { fromYear: 1960, toYear: 1979, goals: [{ kind: 'status_quo', priority: 1, params: {} }] },
          { fromYear: 1980, goals: [{ kind: 'independence', priority: 1, params: {} }] }
        ]
      }
    }
  }, names, { startYear: 1980 });
  assert.equal(at1980.scenario.stateGoals['NR Hrvatska'].goals[0].kind, 'independence');

  const overlap = normalizeMapScenario({
    stateGoals: {
      'NR Hrvatska': {
        goalSchedule: [
          { fromYear: 1960, toYear: 1985, goals: [{ kind: 'status_quo', priority: 1, params: {} }] },
          { fromYear: 1980, goals: [{ kind: 'independence', priority: 1, params: {} }] }
        ]
      }
    }
  }, names);
  assert.match(overlap.error, /preklapaju/);
});

test('goalSchedule policy: resolveGoalsAtSchedule mijenja samo kad se raspon promijeni', async () => {
  const { resolveGoalsAtSchedule } = await import('../../../shared/government/stateGoalSchedulePolicy.js');
  const schedule = [
    { fromYear: 1960, toYear: 1979, goals: [{ kind: 'status_quo', priority: 1, params: {} }] },
    { fromYear: 1980, goals: [{ kind: 'independence', priority: 1, params: {} }] }
  ];
  const before = resolveGoalsAtSchedule(schedule, 1975, [{ kind: 'status_quo', priority: 1, params: {} }]);
  assert.equal(before.changed, false);
  const after = resolveGoalsAtSchedule(schedule, 1980, [{ kind: 'status_quo', priority: 1, params: {} }]);
  assert.equal(after.changed, true);
  assert.equal(after.goals[0].kind, 'independence');
});

test('Balkanika: KF doprinos 100, univerziteti pod KF, bez UN/vojske, rasporedi od 1945, teznje 1980/1985', () => {
  const { template } = getMapTemplate('balkan-1950');
  const yu = template.states.find((state) => state.name === 'FNR Jugoslavija');
  assert.ok(yu?.memberStates?.every((member) => Number(member.contributionPercent) === 100));
  const budgets = template.states.flatMap((state) => [
    Number(state.startingBudgetEur),
    ...(state.memberStates ?? []).map((member) => Number(member.startingBudgetEur))
  ]);
  assert.ok(budgets.every((budget) => budget === 0), 'svi startni budžeti su 0');
  const madjarska = template.states.find((state) => state.name === 'Mađarska');
  assert.ok(madjarska);
  assert.ok(madjarska.cities.length >= 15, 'Mađarska ima detaljne gradove');
  assert.ok(madjarska.cities.includes('Budimpešta'));
  assert.ok(madjarska.cities.includes('Gyor'));
  assert.equal(template.scenario.stateNationalities.Mađarska, 'mad');
  assert.ok(template.scenario.cities.Gyor?.nationalities?.mad >= 90);
  assert.equal(template.scenario.stateGoals.Mađarska[0].kind, 'protect_kin');
  assert.ok(template.scenario.stateGoals.Mađarska.some((goal) => goal.kind === 'control_cities'));
  const srbija = yu.memberStates.find((member) => member.name === 'NR Srbija');
  assert.ok(srbija.territoryKm2 >= 85000, 'Kosovo i Metohija su u NR Srbiji, ne more');
  assert.ok(srbija.cities.includes('Priština'));
  const hrMember = yu.memberStates.find((member) => member.name === 'NR Hrvatska');
  assert.ok(hrMember.cities.includes('Knin'));
  assert.ok(template.scenario.cities.Knin.nationalities.srb >= 50);
  const rules = template.scenario.confederationRules;
  for (const name of ['NR Slovenija', 'NR Hrvatska', 'NR Bosna i Hercegovina', 'NR Srbija', 'NR Crna Gora', 'NR Makedonija']) {
    assert.equal(rules[name].unAllowed, false, name);
    assert.equal(rules[name].armyAllowed, false, name);
    assert.equal(rules[name].universityControl, 'federal', name);
    assert.equal(rules[name].stanceSchedule[0].fromYear, 1945, name);
  }
  // Issue #327 / #618: prvi raspon ciljeva svake drzave pocinje 1945 (start Balkanike); Rumunija u doba Informbiroa nema savez sa FNRJ.
  for (const [name, entry] of Object.entries(template.scenario.stateGoals)) {
    if (entry.goalSchedule) assert.equal(entry.goalSchedule[0].fromYear, 1945, name);
  }
  const romania = template.scenario.stateGoals['NR Rumunija'].goalSchedule;
  assert.equal(romania[0].goals.some((goal) => goal.kind === 'alliance_with'), false);
  assert.equal(romania[1].fromYear, 1960);
  const hr = template.scenario.stateGoals['NR Hrvatska'];
  assert.ok(hr.goalSchedule.some((band) => band.fromYear === 1980 && band.goals[0].kind === 'independence'));
  const hercegBosna = (goal) => goal.kind === 'form_state' && goal.params.formedStateName === 'Herceg Bosna';
  assert.equal(hr.goalSchedule.filter(({ fromYear }) => fromYear < 1990).some(({ goals }) => goals.some(hercegBosna)), false);
  for (const band of hr.goalSchedule.filter(({ fromYear }) => fromYear >= 1990)) {
    const goal = band.goals.find(hercegBosna);
    assert.ok(goal, `Herceg Bosna u rasponu od ${band.fromYear}`);
    assert.equal(goal.params.hostStateName, 'NR Bosna i Hercegovina');
    assert.deepEqual(goal.params.cityNames, ['Mostar', 'Široki Brijeg', 'Livno']);
  }
  const bih = template.scenario.stateGoals['NR Bosna i Hercegovina'];
  assert.ok(bih.goalSchedule.some((band) => band.fromYear === 1985 && band.goals[0].kind === 'independence'));
  const mk = template.scenario.stateGoals['NR Makedonija'];
  assert.ok(mk.goalSchedule.some((band) => band.fromYear === 1980 && band.goals[0].kind === 'independence'));
  const sr = template.scenario.stateGoals['NR Srbija'];
  const band1990 = sr.goalSchedule.find((band) => band.fromYear === 1990);
  assert.ok(band1990.goals.some((goal) => goal.kind === 'protect_kin'));
  const rs = band1990.goals.find((goal) => goal.kind === 'form_state' && goal.params.formedStateName === 'Republika Srpska');
  const rsk = band1990.goals.find((goal) => goal.kind === 'form_state' && goal.params.formedStateName === 'Republika Srpska Krajina');
  assert.ok(rs);
  assert.deepEqual(rs.params.cityNames, ['Banja Luka', 'Bijeljina', 'Prijedor', 'Foča']);
  assert.ok(rsk);
  assert.deepEqual(rsk.params.cityNames, ['Knin', 'Glina', 'Benkovac', 'Vukovar']);
  // Na startu 1950 jos nije independence — teznja krece kasnije.
  assert.equal(hr.goals[0].kind, 'status_quo');
});

test('formStateKinPolicy: found -> fund/uprising po prioritetu', async () => {
  const { planFormStateKinAction, FORM_STATE_UPRISING_SHARE } = await import('../../../shared/government/formStateKinPolicy.js');
  const goals = [
    { kind: 'protect_kin', priority: 1, params: {} },
    {
      kind: 'form_state', priority: 2, params: {
        formedStateName: 'Republika Srpska', hostStateId: 10, cityIds: [5]
      }
    }
  ];
  const found = planFormStateKinAction({
    goals,
    stateNameKeys: new Set(),
    foreignBalance: 50000,
    hostCandidates: [{ stateId: 10, name: 'BiH' }]
  });
  assert.equal(found.type, 'found');
  assert.equal(found.name, 'Republika Srpska');
  assert.equal(found.hostStateId, 10);

  const uprising = planFormStateKinAction({
    goals,
    stateNameKeys: new Set(),
    movements: [{
      id: 77, name: 'Republika Srpska', hostStateId: 10, uprisingTargets: [{ stateId: 10, name: 'BiH', cities: [{ population: 100000 }] }]
    }],
    foreignBalance: 200000
  });
  assert.equal(uprising.type, 'uprising');
  assert.equal(uprising.baseShare, FORM_STATE_UPRISING_SHARE);

  const done = planFormStateKinAction({
    goals,
    stateNameKeys: new Set(['republika srpska']),
    foreignBalance: 50000,
    hostCandidates: [{ stateId: 10, name: 'BiH' }]
  });
  assert.equal(done, null);
});

test('formStateKinPolicy: postojeci pokret zadrzava svoj cilj (fokus prag) i ceka domacina koji se odvaja', async () => {
  const { planFormStateKinAction, FORM_STATE_UPRISING_SHARE } = await import('../../../shared/government/formStateKinPolicy.js');
  const goals = [
    { kind: 'form_state', priority: 2, params: { formedStateName: 'Republika Srpska Krajina', hostStateId: 20, cityIds: [9] } }
  ];
  const movement = { id: 88, name: 'Republika Srpska Krajina', hostStateId: 20 };
  const targets = [{ stateId: 20, name: 'Hrvatska', cities: [{ population: 30000 }] }];
  // Ime vlade u egzilu vec postoji medju drzavama: ustanak i dalje ide sa fokus pragom.
  const uprising = planFormStateKinAction({
    goals, stateNameKeys: new Set(['republika srpska krajina']), movements: [{ ...movement, uprisingTargets: targets }], foreignBalance: 200000
  });
  assert.equal(uprising.type, 'uprising');
  assert.equal(uprising.baseShare, FORM_STATE_UPRISING_SHARE);
  // Domacin jos u mirnoj federaciji: nema ustanka ni osnivanja.
  const waiting = planFormStateKinAction({
    goals, stateNameKeys: new Set(), movements: [{ ...movement, uprisingTargets: targets }], foreignBalance: 200000, readyHostIds: new Set()
  });
  assert.notEqual(waiting?.type, 'uprising');
  const noFound = planFormStateKinAction({
    goals, stateNameKeys: new Set(), foreignBalance: 200000, hostCandidates: [{ stateId: 20, name: 'Hrvatska' }], readyHostIds: new Set()
  });
  assert.equal(noFound, null);
});

test('goalsSignature ne zavisi od redoslijeda ciljeva', async () => {
  const { goalsSignature } = await import('../../../shared/government/stateGoalSchedulePolicy.js');
  const a = [{ kind: 'status_quo', priority: 2, params: {} }, { kind: 'independence', priority: 1, params: {} }];
  assert.equal(goalsSignature(a), goalsSignature([...a].reverse()));
});
