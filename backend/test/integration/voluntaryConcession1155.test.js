import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createWorld, run } from '../helpers/unificationTestHarness.js';

const { findMemberRules } = await import('../../src/repositories/confederation/confederationRulesRepository.js');
const { updateConfederationRulesRecord } = await import('../../src/services/confederation/confederationRulesService.js');
const { updateConfederationContributionsRecord } = await import('../../src/services/confederation/confederationMembershipAdminService.js');

// REQ-SW-1517 (#1155): dobrovoljan ustupak kroz kartice Doprinosi i Pravila republika.
test('dobrovoljan ustupak diže odnos srazmjerno, a povlačenje ga vraća', async () => {
  const { simulationId, id } = await createWorld();
  const relation = async () => Number((await all(
    'SELECT value FROM simulation_relations WHERE simulation_id = ? AND state_a_id = ? AND state_b_id = ?;',
    [simulationId, Math.min(id.K, id.M), Math.max(id.K, id.M)]
  ))[0]?.value ?? 0);
  const contribution = (contributionPercent) => updateConfederationContributionsRecord(simulationId, id.K, { contributions: [{ memberStateId: id.M, contributionPercent }] });
  const rules = (patch) => updateConfederationRulesRecord(simulationId, id.K, { members: [{ stateId: id.M, ...patch }] });

  await run('UPDATE simulation_confederation_members SET contribution_percent = 80, concession_balance = 0, un_allowed = 0 WHERE simulation_id = ? AND member_state_id = ?;', [simulationId, id.M]);
  const start = await relation();
  await contribution(80);
  await contribution(95);
  assert.equal(await relation(), start, 'veći doprinos ne nosi novu kaznu odnosa');
  await contribution(80);
  assert.equal(await relation(), start, 'vraćanje ranije oduzetog nije ustupak');
  const record = await contribution(68);
  assert.equal(await relation(), start + 12);
  assert.equal(record.confederationMembers.find(({ stateId }) => stateId === id.M).concessionBalance, 12);

  const current = await findMemberRules(simulationId, id.M);
  await rules({ ...current, unAllowed: true });
  assert.equal(await relation(), start + 22);
  assert.ok((await findMemberRules(simulationId, id.M)).powerBias > current.powerBias);
  await rules({ ...current, unAllowed: false });
  assert.equal(await relation(), start + 12);
  assert.equal((await findMemberRules(simulationId, id.M)).powerBias, current.powerBias);
  const kinds = await all("SELECT DISTINCT kind FROM simulation_relation_events WHERE simulation_id = ? AND kind LIKE 'confederation_%conce%' ORDER BY kind;", [simulationId]);
  assert.deepEqual(kinds.map(({ kind }) => kind), ['confederation_concession_withdrawn', 'confederation_voluntary_concession']);
});
