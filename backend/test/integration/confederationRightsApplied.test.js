import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { zeroWeaponLimits } from '../../../shared/confederation/index.js';

process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-rights-applied-')), 'rd.sqlite');

const { all, initializeDatabase } = await import('../../src/config/database.js');
const { createSimulationFromTemplate } = await import('../../src/services/maps/templateCreationService.js');
const { answerPendingDecision, createPendingDecision } = await import('../../src/services/government/pendingDecisionService.js');
const { findMemberRules, saveMemberRules, saveMemberStance } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { ensureWeaponsAllowedByConfederation } = await import('../../src/repositories/confederation/memberWeaponLimitRepository.js');
const { default: app } = await import('../../src/app.js');

await initializeDatabase();
const server = app.listen(0);
test.after(() => server.close());

test('protivponuda mijenja limit samo odobrene kategorije i nagradjuje stvarni ustupak', async () => {
  const simulation = await createSimulationFromTemplate({
    mapTemplateId: 'balkan-1950',
    mode: 'single_player',
    players: [{ name: 'Ana' }],
    stateControl: { s0: 0 }
  });
  const { id, states } = simulation;
  const federation = states.find(({ name }) => name === 'FNR Jugoslavija').id;
  const member = states.find(({ name }) => name === 'NR Hrvatska').id;
  const limits = { ...zeroWeaponLimits(), armored_vehicles: 2, tanks: 1 };
  await saveMemberRules(id, federation, member, { unAllowed: false, armyAllowed: true, armyLimit: 800, weaponLimits: limits });
  await saveMemberStance(id, member, { powerBias: -30, independenceDesire: 90 });

  const counterLimits = { ...limits, armored_vehicles: 6 };
  async function answer() {
    const decision = await createPendingDecision({
      simulationId: id, stateId: federation, post: 'foreign', optionKey: 'foreign.consent',
      kind: 'confederation_rights_demand', visibleTurn: 0, summary: 'Veci limit oklopnih vozila',
      payload: { memberId: member, rules: { weaponLimits: { armored_vehicles: 10 } } }
    });
    await answerPendingDecision(id, federation, decision, 'confirm', null, { rules: { weaponLimits: { armored_vehicles: 6 } } });
  }

  await answer();
  const applied = await findMemberRules(id, member);
  assert.equal(applied.armyLimit, 800);
  assert.equal(applied.unAllowed, false);
  assert.deepEqual(applied.weaponLimits, counterLimits);
  await ensureWeaponsAllowedByConfederation(id, member, { armored_vehicles: 6, tanks: 1 });
  await assert.rejects(
    ensureWeaponsAllowedByConfederation(id, member, { armored_vehicles: 7 }),
    { code: 'confederation_weapon_denied' }
  );
  assert.equal(applied.independenceDesire, 87);

  await answer();
  assert.equal((await findMemberRules(id, member)).independenceDesire, 87);
  const [relation] = await all(
    'SELECT value FROM simulation_relations WHERE simulation_id = ? AND state_a_id = ? AND state_b_id = ?;',
    [id, Math.min(federation, member), Math.max(federation, member)]
  );
  assert.equal(relation.value, 3);

  const invalidDecision = await createPendingDecision({
    simulationId: id, stateId: federation, post: 'foreign', optionKey: 'foreign.consent',
    kind: 'confederation_rights_demand', visibleTurn: 0, summary: 'Nevažeći vojni uslovi',
    payload: { memberId: member, contributionPercent: 25, rules: { weaponLimits: { armored_vehicles: -1 } } }
  });
  await answerPendingDecision(id, federation, invalidDecision, 'confirm');
  const afterInvalid = await findMemberRules(id, member);
  assert.equal(afterInvalid.contributionPercent, applied.contributionPercent);
  assert.deepEqual(afterInvalid.weaponLimits, counterLimits);
  const [failed] = await all('SELECT status FROM simulation_pending_decisions WHERE id = ?;', [invalidDecision]);
  assert.equal(failed.status, 'failed');
});
