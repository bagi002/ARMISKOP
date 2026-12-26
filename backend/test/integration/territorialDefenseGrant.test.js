import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { CONFEDERATION_POLICY } from '../../../shared/confederation/confederationPolicy.js';
import {
  TERRITORIAL_DEFENSE_RIGHT, isTerritorialDefensePulse, planTerritorialDefenseGrants
} from '../../../shared/confederation/territorialDefenseGrant.js';

// AI KF daje republikama bez vojske najmanju teritorijalnu odbranu (Issue #395, REQ-SW-915),
// samo kad politika KF to dozvoljava (Issue #669).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-kf-to-')), 'kf.sqlite');

const { all, initializeDatabase, run } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { applyTerritorialDefenseGrants } = await import('../../src/services/confederation/territorialDefenseGrantService.js');

await initializeDatabase();

test('plan: samo republike bez prava na vojsku dobijaju malu TO bez teskog naoruzanja', () => {
  const plan = planTerritorialDefenseGrants([{ memberId: 1, armyAllowed: false }, { memberId: 2, armyAllowed: true }]);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].memberId, 1);
  assert.equal(plan[0].armyLimit, TERRITORIAL_DEFENSE_RIGHT.armyLimit);
  assert.ok(plan[0].armyLimit > 0 && plan[0].armyLimit < 1000);
  assert.equal(plan[0].weaponLimits.tanks, 0);
  assert.equal(plan[0].weaponLimits.aircraft, 0);
});

test('plan: pod Centralizmom KF ne daje TO, pod ostalim politikama daje', () => {
  const members = [{ memberId: 1, armyAllowed: false }];
  assert.deepEqual(planTerritorialDefenseGrants(members, CONFEDERATION_POLICY.central), []);
  for (const key of ['balanced', 'selective', 'broad']) {
    assert.equal(planTerritorialDefenseGrants(members, CONFEDERATION_POLICY[key]).length, 1, key);
  }
});

test('puls je januar poslije startne godine', () => {
  assert.equal(isTerritorialDefensePulse({ currentYear: 1951, currentMonth: 1, startYear: 1950 }), true);
  assert.equal(isTerritorialDefensePulse({ currentYear: 1950, currentMonth: 1, startYear: 1950 }), false);
  assert.equal(isTerritorialDefensePulse({ currentYear: 1951, currentMonth: 5, startYear: 1950 }), false);
});

test('Balkanika: pod Centralizmom 1946. nema TO; od 1963. sve AI republike dobijaju TO jednom, igracu se ne dira', async () => {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950', mode: 'single_player', players: [{ name: 'Ana' }], stateControl: { s1: 0 }
  });
  const simulationId = Number(simulation.id);
  const rows = () => all(
    `SELECT m.member_state_id AS id, m.army_allowed AS allowed, m.army_limit AS lim, m.weapon_limits AS weapons, s.player_id AS playerId
       FROM simulation_confederation_members m JOIN simulation_states s ON s.id = m.member_state_id
      WHERE m.simulation_id = ? ORDER BY m.member_state_id;`,
    [simulationId]
  );
  await run('UPDATE simulations SET current_year = 1945, current_month = 1 WHERE id = ?;', [simulationId]);
  assert.deepEqual(await applyTerritorialDefenseGrants(simulationId), []);
  await run('UPDATE simulations SET current_year = 1946, current_month = 1 WHERE id = ?;', [simulationId]);
  assert.deepEqual(await applyTerritorialDefenseGrants(simulationId), [], 'Centralizam 1945-1962');
  assert.ok((await rows()).every((member) => Number(member.allowed) === 0));
  await run('UPDATE simulations SET current_year = 1963, current_month = 1 WHERE id = ?;', [simulationId]);
  const granted = await applyTerritorialDefenseGrants(simulationId);
  const members = await rows();
  const ai = members.filter((member) => member.playerId === null);
  assert.ok(ai.length >= 5);
  assert.equal(granted.length, members.filter((member) => member.playerId === null).length);
  for (const member of ai) {
    assert.equal(Number(member.allowed), 1);
    assert.equal(Number(member.lim), TERRITORIAL_DEFENSE_RIGHT.armyLimit);
    assert.equal(JSON.parse(member.weapons).tanks, 0);
  }
  assert.deepEqual(await applyTerritorialDefenseGrants(simulationId), []);
});
