import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  TERRITORIAL_DEFENSE_MIN_YEARS, TERRITORIAL_DEFENSE_RIGHT, isTerritorialDefensePulse, planTerritorialDefenseGrants
} from '../../shared/confederation/territorialDefenseGrant.js';

// AI KF daje republikama bez vojske najmanju teritorijalnu odbranu (Issue #395, REQ-SW-915; Issue #663).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-kf-to-')), 'kf.sqlite');

const { all, initializeDatabase, run } = await import('../src/config/database.js');
const { createSimulationFromTemplate } = await import('../src/services/maps/templateCreationService.js');
const { applyTerritorialDefenseGrants } = await import('../src/services/confederation/territorialDefenseGrantService.js');

await initializeDatabase();

test('plan: samo republike bez prava na vojsku i sa dijelom svog budzeta dobijaju malu TO (Issue #663)', () => {
  const plan = planTerritorialDefenseGrants([
    { memberId: 1, armyAllowed: false, contributionPercent: 80 },
    { memberId: 2, armyAllowed: true, contributionPercent: 80 },
    { memberId: 3, armyAllowed: false, contributionPercent: 100 }
  ]);
  assert.equal(plan.length, 1);
  assert.equal(plan[0].memberId, 1);
  assert.equal(plan[0].armyLimit, TERRITORIAL_DEFENSE_RIGHT.armyLimit);
  assert.ok(plan[0].armyLimit > 0 && plan[0].armyLimit < 1000);
  assert.equal(plan[0].weaponLimits.tanks, 0);
  assert.equal(plan[0].weaponLimits.aircraft, 0);
});

test('puls je januar tek od startYear + 20 godina (Issue #663)', () => {
  assert.equal(isTerritorialDefensePulse({ currentYear: 1946, currentMonth: 1, startYear: 1945 }), false);
  assert.equal(isTerritorialDefensePulse({ currentYear: 1964, currentMonth: 1, startYear: 1945 }), false);
  assert.equal(isTerritorialDefensePulse({ currentYear: 1945 + TERRITORIAL_DEFENSE_MIN_YEARS, currentMonth: 1, startYear: 1945 }), true);
  assert.equal(isTerritorialDefensePulse({ currentYear: 1945 + TERRITORIAL_DEFENSE_MIN_YEARS, currentMonth: 5, startYear: 1945 }), false);
});

test('Balkanika: 1946/1947 i dok je doprinos 100% nema TO; od 1965 sa manjim doprinosom AI republike dobijaju TO jednom', async () => {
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
  await run('UPDATE simulations SET current_year = 1947, current_month = 1 WHERE id = ?;', [simulationId]);
  assert.deepEqual(await applyTerritorialDefenseGrants(simulationId), []);

  // I 1965. bez svog budzeta (doprinos 100%) republike ne dobijaju automatsku TO.
  await run('UPDATE simulations SET current_year = 1965, current_month = 1 WHERE id = ?;', [simulationId]);
  assert.deepEqual(await applyTerritorialDefenseGrants(simulationId), []);

  // Kada KF spusti doprinos ispod 100%, AI republike dobijaju TO jednom, igracu se ne dira.
  await run('UPDATE simulation_confederation_members SET contribution_percent = 80 WHERE simulation_id = ?;', [simulationId]);
  const granted = await applyTerritorialDefenseGrants(simulationId);
  const members = await rows();
  const ai = members.filter((member) => member.playerId === null);
  assert.ok(ai.length >= 5);
  assert.equal(granted.length, ai.length);
  for (const member of ai) {
    assert.equal(Number(member.allowed), 1);
    assert.equal(Number(member.lim), TERRITORIAL_DEFENSE_RIGHT.armyLimit);
    assert.equal(JSON.parse(member.weapons).tanks, 0);
  }
  assert.deepEqual(await applyTerritorialDefenseGrants(simulationId), []);
});
