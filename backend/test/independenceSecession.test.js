import test from 'node:test';
import assert from 'node:assert/strict';
import {
  decideIndependenceResponse,
  requirePassageTurns,
  requireSplitPercent,
  splitPersonnel
} from '../../shared/confederation/index.js';
import {
  all,
  createArmyWithUnit,
  createConfederation,
  createSimulation,
  createState,
  removeTemporaryDatabase,
  strongTank
} from './warBattleTestHarness.js';

const { declareIndependence, respondIndependenceCrisis } = await import(
  '../src/services/confederation/independenceService.js'
);

test.after(removeTemporaryDatabase);

test('politika nezavisnosti: prolaz, split i AI odgovor', () => {
  assert.ok(requirePassageTurns(2).error);
  assert.equal(requirePassageTurns(4).value, 4);
  assert.ok(requireSplitPercent(5).error);
  assert.equal(requireSplitPercent(30).value, 30);
  assert.deepEqual(splitPersonnel(1000, 30), { kept: 700, leaving: 300 });
  // Bez uslova prolaza u mandatu: rat (fallback).
  assert.equal(decideIndependenceResponse({ relation: -10 }).response, 'war');
  assert.equal(decideIndependenceResponse({ relation: 5 }).response, 'war');
  // Opstanak KF: rat tek ispod -30; inace mirno ako su uslovi uneseni.
  assert.equal(
    decideIndependenceResponse({ relation: -10 }, { independencePassageTurns: 4, independenceSplitPercent: 30 }).response,
    'peaceful'
  );
  assert.equal(
    decideIndependenceResponse({ relation: -40 }, { independencePassageTurns: 4, independenceSplitPercent: 30 }).response,
    'war'
  );
  assert.equal(
    decideIndependenceResponse({ relation: 5 }, { independencePassageTurns: 4, independenceSplitPercent: 30 }).response,
    'peaceful'
  );
});

test('proglasenje nezavisnosti brise clanstvo i mirni odgovor daje prolaz', async () => {
  const simulationId = await createSimulation('Nezavisnost');
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const croatiaId = await createState(simulationId, 'Hrvatska', 40000);
  const bosniaId = await createState(simulationId, 'BiH', 35000);
  // Tri clanice: izlazak jedne ne raspada KF (REQ-SW-648).
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, croatiaId, bosniaId]);
  await createArmyWithUnit(simulationId, federationId, 'JNA', '1. brigada', [strongTank]);

  const declared = await declareIndependence(simulationId, croatiaId);
  assert.equal(declared.confederationId, federationId);
  assert.equal(declared.status, 'awaiting_response');

  const [membership] = await all(
    'SELECT id FROM simulation_confederation_members WHERE member_state_id = ?;',
    [croatiaId]
  );
  assert.equal(membership, undefined, 'clanstvo je obrisano odmah');

  const [pending] = await all(
    "SELECT kind FROM simulation_pending_decisions WHERE simulation_id = ? AND kind = 'independence_response';",
    [simulationId]
  );
  assert.ok(pending, 'konfederacija dobija odluku independence_response');

  const peaceful = await respondIndependenceCrisis(simulationId, declared.crisisId, {
    response: 'peaceful',
    passageTurns: 4,
    splitPercent: 30
  });
  assert.equal(peaceful.response, 'peaceful');
  assert.equal(peaceful.passageTurns, 4);

  const [treaty] = await all(
    "SELECT kind, grantee_state_id FROM simulation_treaties WHERE simulation_id = ? AND kind = 'passage' AND status = 'active';",
    [simulationId]
  );
  assert.ok(treaty, 'upisan je sporazum prava prolaza');
  assert.equal(Number(treaty.grantee_state_id), federationId);
});

test('odgovor ratom otvara rat konfederacija vs republika', async () => {
  const simulationId = await createSimulation('Rat za nezavisnost');
  const serbiaId = await createState(simulationId, 'Srbija', 50000);
  const sloveniaId = await createState(simulationId, 'Slovenija', 20000);
  const bosniaId = await createState(simulationId, 'BiH', 30000);
  const federationId = await createConfederation(simulationId, 'SFRJ', [serbiaId, sloveniaId, bosniaId]);
  const declared = await declareIndependence(simulationId, sloveniaId);
  const war = await respondIndependenceCrisis(simulationId, declared.crisisId, { response: 'war' });
  assert.equal(war.response, 'war');
  assert.ok(war.warId);

  const participants = await all(
    'SELECT state_id, side FROM simulation_war_participants WHERE war_id = ? ORDER BY side;',
    [war.warId]
  );
  assert.equal(participants.length, 2);
  assert.ok(participants.some((row) => Number(row.state_id) === federationId && row.side === 'A'));
  assert.ok(participants.some((row) => Number(row.state_id) === sloveniaId && row.side === 'B'));
});
