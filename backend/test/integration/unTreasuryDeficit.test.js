import assert from 'node:assert/strict';
import test from 'node:test';
import { all, createSimulation, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';

const { applyUnTreasuryDelta } = await import('../../src/repositories/simulationUnTreasuryRepository.js');

async function prepareTreasury(name, balance) {
  const simulationId = await createSimulation(name);
  const [un] = await all('SELECT id FROM simulation_states WHERE simulation_id = ? AND is_un_entity = 1;', [simulationId]);
  await run('UPDATE simulation_states SET starting_budget = ? WHERE id = ?;', [balance, un.id]);
  return { simulationId, unStateId: Number(un.id) };
}

async function readTreasury({ simulationId, unStateId }) {
  const [state] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [unStateId]);
  const [organization] = await all('SELECT treasury_budget FROM simulation_un_organizations WHERE simulation_id = ?;', [simulationId]);
  return [Number(state.starting_budget), Number(organization.treasury_budget)];
}

// REQ-SW-794 (Issue #161)
test('uplata u UN trezor u minusu prolazi i smanjuje minus', async () => {
  const treasury = await prepareTreasury('UN minus uplata', -1000);
  await applyUnTreasuryDelta(treasury.simulationId, treasury.unStateId, 400);
  assert.deepEqual(await readTreasury(treasury), [-600, 0]);
  await applyUnTreasuryDelta(treasury.simulationId, treasury.unStateId, 900);
  assert.deepEqual(await readTreasury(treasury), [300, 300]);
});

test('isplata bez pokrica se i dalje odbija i ne mijenja stanje', async () => {
  for (const balance of [-1000, 100]) {
    const treasury = await prepareTreasury(`UN isplata ${balance}`, balance);
    await assert.rejects(applyUnTreasuryDelta(treasury.simulationId, treasury.unStateId, -200), /UN trezor nema dovoljno sredstava/);
    assert.equal((await readTreasury(treasury))[0], balance);
  }
  const covered = await prepareTreasury('UN isplata sa pokricem', 200);
  await applyUnTreasuryDelta(covered.simulationId, covered.unStateId, -200);
  assert.deepEqual(await readTreasury(covered), [0, 0]);
});

test.after(removeTemporaryDatabase);
