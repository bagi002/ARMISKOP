import assert from 'node:assert/strict';
import test from 'node:test';
import {
  all,
  buildWarScenario,
  createPeaceAgreementRecord,
  createWarRecord,
  executeSimulationNextTurn,
  getWarDetailRecord,
  strongTank,
  weakTank
} from '../helpers/warBattleTestHarness.js';

const { ensurePeaceArmsLimitAllowsPurchase, resolvePeaceArmsLimit } = await import('../../src/repositories/simulationPeaceObligationRepository.js');
const {
  isObligationActive,
  resolveDisarmamentRemoval,
  resolveObligationEnd
} = await import('../../../shared/peace/peaceClauseCatalog.js');

function peace(scenario, clauses, extra = {}) {
  return createPeaceAgreementRecord(scenario.simulationId, scenario.warId, {
    name: 'Mir sa obavezama',
    scope: 'comprehensive',
    signatoryParticipantIds: [scenario.attackerParticipantId, scenario.defenderParticipantId],
    clauses,
    ...extra
  });
}

async function budgetOf(stateId) {
  const [row] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [stateId]);
  return Number(row.starting_budget);
}

test('opste odredbe bez parametara se vise ne prihvataju', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await assert.rejects(() => peace(scenario, [{ type: 'general', title: 'Tekst', description: 'Bez posledica' }]), /opšte odredbe/);
});

test('jednokratna isplata odmah prenosi budzet i odbija se bez pokrica', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await assert.rejects(() => peace(scenario, [{ type: 'lump_sum_payment', payerParticipantId: scenario.defenderParticipantId,
    payeeParticipantId: scenario.attackerParticipantId, amount: 5000000 }]), /budžeta/);

  const detail = await peace(scenario, [{ type: 'lump_sum_payment', payerParticipantId: scenario.defenderParticipantId,
    payeeParticipantId: scenario.attackerParticipantId, amount: 250000 }]);
  assert.equal(await budgetOf(scenario.defenderStateId), 750000);
  assert.equal(await budgetOf(scenario.attackerStateId), 1250000);
  const clause = detail.peaceAgreements[0].clauses[0];
  assert.equal(clause.type, 'lump_sum_payment');
  assert.equal(clause.parameters.payer.stateName, 'Odbrambena');
});

test('razoruzanje odmah uklanja procenat komada kategorije', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const detail = await peace(scenario, [{ type: 'disarmament', participantId: scenario.defenderParticipantId, category: 'tanks', percent: 50 }]);
  const [row] = await all(
    `SELECT SUM(aws.quantity) AS quantity FROM simulation_army_weapon_stacks aws
     INNER JOIN simulation_armies sa ON sa.id = aws.army_id WHERE sa.state_id = ?;`,
    [scenario.defenderStateId]
  );
  assert.equal(Number(row.quantity), 5);
  assert.equal(detail.peaceAgreements[0].clauses[0].parameters.removedQuantity, 5);
});

test('pakt o nenapadanju blokira novi rat dok traje', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await peace(scenario, [{ type: 'non_aggression', firstParticipantId: scenario.attackerParticipantId,
    secondParticipantId: scenario.defenderParticipantId, durationMonths: 3 }]);
  const newWar = () => createWarRecord(scenario.simulationId, {
    name: 'Revans', sideAName: 'A', sideBName: 'B',
    sideAParticipantIds: [scenario.attackerStateId], sideBParticipantIds: [scenario.defenderStateId]
  });
  await assert.rejects(newWar, /nenapadanju/);
  await executeSimulationNextTurn(scenario.simulationId);
  await newWar();
});

test('ogranicenje naoruzanja vazi za kupovinu, a danak se placa svaki potez', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await peace(scenario, [
    { type: 'arms_limitation', participantId: scenario.defenderParticipantId, category: 'tanks', maxQuantity: 12, durationMonths: 6 },
    { type: 'income_tribute', debtorParticipantId: scenario.defenderParticipantId,
      creditorParticipantId: scenario.attackerParticipantId, percent: 10, durationMonths: 3 }
  ]);
  const limit = await resolvePeaceArmsLimit(scenario.simulationId, scenario.defenderStateId, 'tanks');
  assert.deepEqual([limit.maxQuantity, limit.currentQuantity], [12, 10]);
  await ensurePeaceArmsLimitAllowsPurchase(scenario.simulationId, scenario.defenderStateId, 'tanks', 2);
  await assert.rejects(() => ensurePeaceArmsLimitAllowsPurchase(scenario.simulationId, scenario.defenderStateId, 'tanks', 3), /još 2/);
  await ensurePeaceArmsLimitAllowsPurchase(scenario.simulationId, scenario.defenderStateId, 'artillery', 100);

  await executeSimulationNextTurn(scenario.simulationId);
  const paidAfterFirstTurn = await tributePaid(scenario.simulationId);
  assert.ok(paidAfterFirstTurn > 0);
  await executeSimulationNextTurn(scenario.simulationId);
  assert.equal(await tributePaid(scenario.simulationId), paidAfterFirstTurn);
  const detail = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  assert.equal(detail.peaceAgreements[0].clauses[1].obligationPaidAmount, paidAfterFirstTurn);
});

async function tributePaid(simulationId) {
  const [row] = await all(
    "SELECT paid_amount FROM simulation_peace_obligations WHERE simulation_id = ? AND obligation_type = 'income_tribute';",
    [simulationId]
  );
  return Number(row.paid_amount);
}

test('demilitarizovana zona zahteva mapu simulacije', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await assert.rejects(() => peace(scenario, [{ type: 'demilitarized_zone', mapCells: [1, 2], durationMonths: 12 }]), /mapu/);
});

test('zajednicka pravila obaveza: trajanje i raspodela razoruzanja', () => {
  const end = resolveObligationEnd({ turnNumber: 4, currentYear: 2030, currentMonth: 11 }, 6);
  assert.deepEqual(end, { turnNumber: 6, year: 2031, month: 5 });
  assert.equal(isObligationActive({ startsTurnNumber: 4, untilTurnNumber: 6 }, 5), true);
  assert.equal(isObligationActive({ startsTurnNumber: 4, untilTurnNumber: 6 }, 6), false);
  const plan = resolveDisarmamentRemoval([{ id: 1, quantity: 3 }, { id: 2, quantity: 7 }], 30);
  assert.equal(plan.removed, 3);
  assert.deepEqual(plan.stacks.map((stack) => stack.remove), [1, 2]);
});
