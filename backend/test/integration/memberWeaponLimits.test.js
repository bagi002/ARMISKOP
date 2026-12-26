import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import {
  WEAPON_LIMIT_CATEGORIES, buildWeaponLimitRequest, decideRightsDemand, grantWeaponLimits, normalizeMemberRules,
  normalizeWeaponLimits, planMemberRightsDemand, resolveWeaponRoom, zeroWeaponLimits
} from '../../../shared/confederation/index.js';
import { planForceUnits, resolveForceTenders, resolveFormationGaps } from '../../../shared/military/index.js';
import { buildRuleDrafts, draftsToPayload, validateRuleDrafts } from '../../../frontend/src/utils/confederationRulesUi.js';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-weapon-limits-')), 'test.sqlite');
const { all, run, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { createSimulationArmy } = await import('../../src/repositories/simulationArmyRepository.js');
const { findMemberRules, saveMemberRules } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { ensureWeaponsAllowedByConfederation, loadStateWeaponRoom } = await import('../../src/repositories/confederation/memberWeaponLimitRepository.js');
const { ensurePurchaseAllowed } = await import('../../src/services/companies/procurementSignService.js');
const { transferSimulationArmyWeaponStacksToArmyRecord } = await import('../../src/services/simulationArmyCrossTransferService.js');
const { ensureMemberWeaponLimitSchema } = await import('../../src/config/schemas/memberWeaponLimitSchema.js');
await initializeDatabase();

// Limiti KF po tipu naoruzanja clanice (REQ-SW-754..756). JNA iz partije 253.
const JNA = { armored_vehicles: 306, artillery: 120, pvo: 111, tanks: 123, helicopters: 39, aircraft: 50 };
const ORDER = ['armored_vehicles', 'artillery', 'pvo', 'tanks', 'helicopters', 'aircraft'];
const ARMY = { unAllowed: false, armyAllowed: true, armyLimit: 800, weaponLimits: zeroWeaponLimits() };
const WANT_ALL = Object.fromEntries(ORDER.map((category) => [category, null]));

test('KF najlakse daje oklopna vozila, pa PVO, helikoptere i na kraju avione', () => {
  assert.deepEqual(WEAPON_LIMIT_CATEGORIES.map((entry) => entry.category), ORDER);
  const granted = (willingness) => Object.entries(grantWeaponLimits(WANT_ALL, ARMY, { willingness, confederationWeapons: JNA }))
    .filter(([, limit]) => limit > 0).map(([category]) => category);
  assert.deepEqual(granted(20), []);
  assert.deepEqual(granted(26), ['armored_vehicles']);
  assert.deepEqual(granted(36), ['armored_vehicles', 'artillery', 'pvo']);
  assert.deepEqual(granted(52), ORDER.slice(0, 5));
  assert.deepEqual(granted(70), ORDER);
});

test('limit raste u koraku do malog dijela naoruzanja KF i ne prelazi trazeno', () => {
  let rules = ARMY;
  const first = grantWeaponLimits(WANT_ALL, rules, { willingness: 90, confederationWeapons: JNA });
  assert.ok(first.armored_vehicles > 0 && first.armored_vehicles < 45);
  for (let round = 0; round < 20; round += 1) {
    rules = { ...rules, weaponLimits: grantWeaponLimits(WANT_ALL, rules, { willingness: 90, confederationWeapons: JNA }) };
  }
  assert.deepEqual(rules.weaponLimits, { armored_vehicles: 45, artillery: 14, pvo: 8, tanks: 7, helicopters: 1, aircraft: 2 });
  assert.equal(grantWeaponLimits({ ...zeroWeaponLimits(), pvo: 1 }, ARMY, { willingness: 90, confederationWeapons: JNA }).pvo, 1);
  // Zatecen visi limit se ne oduzima, a tip koji KF nema ne moze dati.
  const high = { ...ARMY, weaponLimits: { ...zeroWeaponLimits(), aircraft: 10 } };
  assert.equal(grantWeaponLimits(WANT_ALL, high, { willingness: 90, confederationWeapons: JNA }).aircraft, 10);
  assert.equal(grantWeaponLimits(WANT_ALL, ARMY, { willingness: 90, confederationWeapons: {} }).armored_vehicles, 0);
});

test('odluka KF: umjereno jaka clanica dobija oklop, ali ne i avione; bez zahtjeva limiti ostaju', () => {
  const decide = (weaponLimits) => decideRightsDemand({
    relation: -12, memberStrength: 60, memberPowerBias: -40, memberIndependenceDesire: 75, leaveRelation: -10,
    memberStances: [], currentContribution: 85, currentRules: ARMY, confederationSoldiers: 12387, confederationWeapons: JNA,
    request: { contributionPercent: null, rules: { unAllowed: false, armyAllowed: true, armyLimit: null, weaponLimits } }
  });
  const verdict = decide(WANT_ALL);
  assert.equal(verdict.accept, true, verdict.reason);
  assert.ok(verdict.counter.rules.weaponLimits.armored_vehicles > 0, verdict.reason);
  assert.equal(verdict.counter.rules.weaponLimits.aircraft, 0);
  assert.deepEqual(decide(undefined).counter.rules.weaponLimits, zeroWeaponLimits());
});

test('AI clanica trazi limite od najlakseg tipa; lojalna KF ne trazi', () => {
  const soft = buildWeaponLimitRequest(ARMY, 'soft');
  assert.ok(soft.armored_vehicles > 0 && soft.pvo > 0);
  assert.equal(soft.aircraft, 0);
  assert.ok(buildWeaponLimitRequest(ARMY, 'hard').aircraft > 0);
  assert.equal(buildWeaponLimitRequest({ ...ARMY, weaponLimits: null }, 'hard'), null);
  const plan = (powerBias) => planMemberRightsDemand({
    membership: { name: 'SR Hrvatska', contributionPercent: 85 }, desiredContributionPercent: 85, relation: -5,
    rules: { ...ARMY, powerBias, independenceDesire: 60 }
  });
  assert.match(plan(-30).reason, /oklopna vozila/);
  assert.equal(plan(50).action, null);
});

test('validacija i pravila: prazno je bez limita, izostavljeno ne mijenja', () => {
  assert.match(normalizeWeaponLimits({ tanks: -1 }).error, /Tenkovi/);
  assert.equal(normalizeWeaponLimits(WANT_ALL).limits, null);
  assert.equal('weaponLimits' in normalizeMemberRules({ armyAllowed: true }).rules, false);
  const drafts = buildRuleDrafts([{ stateId: 1, name: 'A', ...ARMY }]);
  assert.equal(drafts[0].weaponLimits.pvo, '0');
  assert.deepEqual(draftsToPayload(drafts)[0].weaponLimits, zeroWeaponLimits());
  drafts[0].weaponLimits.pvo = '1.5';
  assert.match(validateRuleDrafts(drafts), /PVO/);
});

test('general ne planira ni tender ni jedinicu zabranjenog tipa', () => {
  const army = { groups: [], stacks: [], reserveCounts: {}, pendingByCategory: {}, offers: { aircraft: { price: 1 }, armored_vehicles: { price: 1 } } };
  assert.ok(planForceUnits(army, null).includes('aviation'));
  army.weaponRoom = resolveWeaponRoom({ ...ARMY, weaponLimits: { ...zeroWeaponLimits(), armored_vehicles: 4 } });
  assert.ok(!planForceUnits(army, null, { minUnits: 3 }).includes('aviation'));
  army.offers = {};
  assert.ok(!resolveForceTenders(army, null).some((entry) => entry.category === 'aircraft' || entry.category === 'pvo'));
  const gaps = resolveFormationGaps({ ...army, forceWeapons: { small_arms: 100, armored_vehicles: 30, aircraft: 5 } });
  assert.deepEqual([gaps.small_arms, gaps.armored_vehicles, gaps.aircraft], [100, 4, 0]);
});

async function addStack(simulationId, armyId, category, quantity) {
  const [reserve] = await all('SELECT id FROM simulation_army_groups WHERE army_id = ? AND is_default = 1;', [armyId]);
  const result = await run(`INSERT INTO simulation_army_weapon_stacks (simulation_id, army_id, group_id, name, category, attack, defense, health, price, quantity)
    VALUES (?, ?, ?, ?, ?, 1, 1, 1, 100, ?);`, [simulationId, armyId, reserve.id, category, category, quantity]);
  return { stackId: Number(result.lastID), reserveId: Number(reserve.id) };
}

test('baza: nabavka i prenos iz KF postuju limit, izlazak ga ukida, popravka cuva zateceno', async () => {
  const game = await createSimulationFromTemplate({ mapTemplateId: 'balkan-1950', mode: 'gm' });
  const id = Number(game.id);
  const idOf = (name) => Number(game.states.find((state) => state.name === name).id);
  const [hr, kf] = [idOf('NR Hrvatska'), idOf('FNR Jugoslavija')];
  const rules = await findMemberRules(id, hr);
  await saveMemberRules(id, kf, hr, { ...rules, armyAllowed: true, armyLimit: 800, weaponLimits: { ...zeroWeaponLimits(), armored_vehicles: 10 } });
  await createSimulationArmy(id, { stateId: hr, name: 'TO' });
  await createSimulationArmy(id, { stateId: kf, name: 'JNA' });
  const armyOf = async (stateId) => Number((await all('SELECT id FROM simulation_armies WHERE state_id = ?;', [stateId]))[0].id);
  const [to, jna] = [await armyOf(hr), await armyOf(kf)];
  const target = await addStack(id, to, 'armored_vehicles', 6);

  assert.equal((await loadStateWeaponRoom(id, hr)).armored_vehicles, 4);
  assert.equal(await loadStateWeaponRoom(id, kf), null);
  await ensurePurchaseAllowed(id, hr, 'armored_vehicles', 4);
  await ensurePurchaseAllowed(id, hr, 'small_arms', 5000);
  await assert.rejects(ensurePurchaseAllowed(id, hr, 'armored_vehicles', 5), /najviše 10/);
  await assert.rejects(ensurePurchaseAllowed(id, hr, 'aircraft', 1), /ne dozvoljava/);

  const planes = await addStack(id, jna, 'aircraft', 5);
  const send = () => transferSimulationArmyWeaponStacksToArmyRecord(id, jna, {
    targetArmyId: to, targetGroupId: target.reserveId, transfers: [{ stackId: planes.stackId, quantity: 2 }]
  });
  await assert.rejects(send(), /ne dozvoljava/);

  // Izostavljeni limiti pri cuvanju ostaju.
  const { weaponLimits: _omit, ...rest } = await findMemberRules(id, hr);
  await saveMemberRules(id, kf, hr, rest);
  assert.equal((await findMemberRules(id, hr)).weaponLimits.armored_vehicles, 10);

  await run('UPDATE simulation_confederation_members SET weapon_limits = NULL WHERE member_state_id = ?;', [hr]);
  await run("DELETE FROM armiskop_data_migrations WHERE id LIKE 'confederation-weapon-limits%';");
  await ensureMemberWeaponLimitSchema(run, all);
  assert.deepEqual((await findMemberRules(id, hr)).weaponLimits, { ...zeroWeaponLimits(), armored_vehicles: 6 });

  await run('DELETE FROM simulation_confederation_members WHERE member_state_id = ?;', [hr]);
  await ensureWeaponsAllowedByConfederation(id, hr, { aircraft: 50 });
  await send();
});
