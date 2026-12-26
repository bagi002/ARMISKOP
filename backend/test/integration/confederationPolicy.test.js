import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  planConfederationPolicyGrants,
  resolveConfederationPolicy
} from '../../../shared/confederation/confederationPolicy.js';
import { decideRightsDemand } from '../../../shared/confederation/confederationBalancePolicy.js';
import { planMemberRightsDemand } from '../../../shared/confederation/rightsDemandPolicy.js';

// Politika ustupaka KF kroz vrijeme (REQ-SW-849 / REQ-SW-850) i ostvarivi zahtjevi republika (REQ-SW-851), Issue #332.
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-kf-policy-')), 'kf.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyConfederationPolicyGrants } = await import('../../src/services/confederation/confederationPolicyGrantService.js');
const { loadConfederationPolicy } = await import('../../src/services/confederation/confederationPolicyService.js');

await initializeDatabase();

const SFRJ = [
  { fromYear: 1945, toYear: 1962, policy: 'central' },
  { fromYear: 1963, toYear: 1973, policy: 'selective' },
  { fromYear: 1974, toYear: 1989, policy: 'broad' },
  { fromYear: 1990, policy: 'central' }
];

test('politika po godini; bez rasporeda vazi balans', () => {
  assert.equal(resolveConfederationPolicy(SFRJ, 1955).key, 'central');
  assert.equal(resolveConfederationPolicy(SFRJ, 1963).key, 'selective');
  assert.equal(resolveConfederationPolicy(SFRJ, 1976).key, 'broad');
  assert.equal(resolveConfederationPolicy(SFRJ, 1991).key, 'central');
  assert.equal(resolveConfederationPolicy([], 1976).key, 'balanced');
  assert.equal(resolveConfederationPolicy([{ fromYear: 1960, policy: 'nepoznata' }], 1976).key, 'balanced');
});

test('samoinicijativni ustupci: selective samo jakim clanicama, broad svima uz donju granicu', () => {
  const members = [
    { memberId: 1, contributionPercent: 100, universityControl: 'federal', strength: 80 },
    { memberId: 2, contributionPercent: 100, universityControl: 'federal', strength: 20 },
    { memberId: 3, contributionPercent: 72, universityControl: 'autonomous', strength: 50 }
  ];
  assert.deepEqual(planConfederationPolicyGrants(resolveConfederationPolicy(SFRJ, 1955), members), []);
  assert.deepEqual(planConfederationPolicyGrants(resolveConfederationPolicy(SFRJ, 1964), members), [
    { memberId: 1, contributionPercent: 96, universityControl: 'guided' }
  ]);
  assert.deepEqual(planConfederationPolicyGrants(resolveConfederationPolicy(SFRJ, 1976), members), [
    { memberId: 1, contributionPercent: 95, universityControl: 'guided' },
    { memberId: 2, contributionPercent: 95, universityControl: 'guided' },
    { memberId: 3, contributionPercent: 70 }
  ]);
});

test('AI republika trazi ostvariv paket; politika KF mijenja ishod istog zahtjeva', () => {
  const rules = { unAllowed: false, armyAllowed: false, armyLimit: 0, universityControl: 'federal', powerBias: -10, independenceDesire: 25 };
  const plan = planMemberRightsDemand({
    membership: { name: 'Slovenija', contributionPercent: 95 }, rules, desiredContributionPercent: 10, relation: -10
  });
  assert.equal(plan.request.contributionPercent, 90);
  assert.equal(plan.request.rules.armyAllowed, false);
  assert.equal(plan.request.rules.universityControl, 'guided');
  const decide = (year) => decideRightsDemand({
    relation: -10, request: plan.request, currentContribution: 95, currentRules: rules,
    memberPowerBias: -10, memberIndependenceDesire: 25, memberStrength: 35, confederationSoldiers: 200000,
    policy: resolveConfederationPolicy(SFRJ, year)
  }, { confederationRelation: 50 });
  const central = decide(1960);
  assert.equal(central.accept, false);
  assert.match(central.reason, /Centralizam/);
  const broad = decide(1976);
  assert.equal(broad.accept, true, broad.reason);
  assert.equal(broad.counter.contributionPercent, 91);
  assert.equal(broad.counter.rules.universityControl, 'guided');
  // Centralizam ne daje univerzitete ni kad KF popusta budzet.
  const generous = decideRightsDemand({
    relation: 60, request: plan.request, currentContribution: 95, currentRules: rules,
    policy: resolveConfederationPolicy(SFRJ, 1960)
  }, { confederationRelation: 50 });
  assert.equal(generous.counter?.rules?.universityControl ?? 'federal', 'federal');
});

test('poslije odbijanja republika ublazi paket; lojalna republika trazi blag korak do 90%', () => {
  const separatist = { unAllowed: false, armyAllowed: false, armyLimit: 0, universityControl: 'federal', powerBias: -30, independenceDesire: 60 };
  const first = planMemberRightsDemand({ membership: { name: 'Hrvatska', contributionPercent: 100 }, rules: separatist, desiredContributionPercent: 10, relation: -10 });
  assert.equal(first.request.contributionPercent, 95);
  assert.equal(first.request.rules.armyAllowed, true);
  const softened = planMemberRightsDemand({
    membership: { name: 'Hrvatska', contributionPercent: 100 }, rules: separatist, desiredContributionPercent: 10, relation: -16, previousRejected: true
  });
  assert.equal(softened.request.contributionPercent, 97);
  assert.equal(softened.request.rules.armyAllowed, false);
  assert.match(softened.reason, /ublaženo poslije odbijanja/);

  const loyal = { unAllowed: false, armyAllowed: false, armyLimit: 0, universityControl: 'federal', powerBias: 25, independenceDesire: 10 };
  const bosnia = planMemberRightsDemand({ membership: { name: 'BiH', contributionPercent: 100 }, rules: loyal, desiredContributionPercent: 10, relation: 5 });
  assert.equal(bosnia.request.contributionPercent, 97);
  assert.equal(bosnia.request.rules.universityControl, 'guided');
  assert.equal(bosnia.request.rules.armyAllowed, false);
  const atFloor = planMemberRightsDemand({
    membership: { name: 'BiH', contributionPercent: 90 }, rules: { ...loyal, universityControl: 'guided' }, desiredContributionPercent: 10, relation: 5
  });
  assert.equal(atFloor.action, null);
});

test('spremna KF daje bar pola ostvarivog zahtjeva, pa djelimican ustupak nije odbijanje', () => {
  const verdict = decideRightsDemand({
    relation: 30, request: { contributionPercent: 94 }, currentContribution: 100, memberStrength: 50
  }, { confederationRelation: 50 });
  assert.equal(verdict.accept, true, verdict.reason);
  assert.ok(verdict.counter.contributionPercent <= 97, String(verdict.counter.contributionPercent));
});

test('mali zahtjev: i centralizam daje minimalan korak; republika ne trazi univerzitete preko granice politike', () => {
  const loyal = { unAllowed: false, armyAllowed: false, armyLimit: 0, universityControl: 'federal', powerBias: 25, independenceDesire: 10 };
  const central = resolveConfederationPolicy(SFRJ, 1955);
  const plan = planMemberRightsDemand({
    membership: { name: 'BiH', contributionPercent: 100 }, rules: loyal, desiredContributionPercent: 10, relation: 0,
    universityMax: central.universityMax
  });
  assert.equal(plan.request.contributionPercent, 97);
  assert.equal(plan.request.rules, null);
  const verdict = decideRightsDemand({
    relation: 0, request: plan.request, currentContribution: 100, currentRules: loyal,
    memberPowerBias: 25, memberIndependenceDesire: 10, memberStrength: 45, policy: central
  }, { confederationRelation: 50 });
  assert.equal(verdict.accept, true, verdict.reason);
  assert.match(verdict.reason, /mali korak/);
  assert.equal(verdict.counter.contributionPercent, 98);
  // Veci zahtjev (5 p.p.) nije mali: centralizam ga odbija.
  const big = decideRightsDemand({
    relation: 0, request: { contributionPercent: 95 }, currentContribution: 100, currentRules: loyal,
    memberPowerBias: 25, memberIndependenceDesire: 10, memberStrength: 45, policy: central
  }, { confederationRelation: 50 });
  assert.equal(big.accept, false);
});

test('Balkanika: AI SFRJ na pulsu 1977 daje svim clanicama, jednom po pulsu; staro ime mape radi', async () => {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s1: 0 }
  });
  const simulationId = Number(simulation.id);
  const kfId = Number(simulation.states.find((state) => state.name === 'FNR Jugoslavija').id);
  const members = () => all(
    'SELECT member_state_id AS id, contribution_percent AS c, university_control AS u FROM simulation_confederation_members WHERE simulation_id = ? ORDER BY id;',
    [simulationId]
  );

  await run('UPDATE simulations SET current_year = 1961, current_month = 1 WHERE id = ?;', [simulationId]);
  assert.deepEqual(await applyConfederationPolicyGrants(simulationId), []);

  await run("UPDATE simulations SET current_year = 1977, current_month = 1, map_name = 'Balkan 1960' WHERE id = ?;", [simulationId]);
  assert.equal((await loadConfederationPolicy(simulationId, kfId)).key, 'broad');
  const granted = await applyConfederationPolicyGrants(simulationId);
  assert.equal(granted.length, 6);
  for (const member of await members()) {
    assert.equal(Number(member.c), 95);
    assert.equal(member.u, 'guided');
  }
  assert.deepEqual(await applyConfederationPolicyGrants(simulationId), []);
  const events = await all(
    "SELECT COUNT(*) AS n FROM simulation_relation_events WHERE simulation_id = ? AND kind = 'confederation_policy_grant';",
    [simulationId]
  );
  assert.equal(Number(events[0].n), 6);
});
