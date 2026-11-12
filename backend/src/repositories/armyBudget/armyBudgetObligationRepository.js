import { all } from '../../config/database.js';
import { roundCents } from '../../../../shared/economy/armyBudgetPolicy.js';
import { estimateArmyTurnCosts } from '../simulationArmyReadinessTurnRepository.js';

// Obaveze vojski za sledeci obracun (REQ-SW-384): plate, odrzavanje i rate ugovora vojske do sledeceg poteza.
async function sumArmyDueInstallments(stateId, maxTurn) {
  const rows = await all(
    `SELECT c.army_id, COALESCE(SUM(i.amount), 0) AS total
     FROM simulation_procurement_installments i
     INNER JOIN simulation_procurement_contracts c ON c.id = i.contract_id
     WHERE c.state_id = ? AND c.army_id IS NOT NULL AND i.status = 'due' AND i.due_turn <= ?
       AND c.status NOT IN ('completed', 'cancelled')
     GROUP BY c.army_id;`,
    [stateId, maxTurn]
  );
  return new Map(rows.map((row) => [Number(row.army_id), Number(row.total) || 0]));
}

async function loadSimulationTurn(simulationId) {
  const [row] = await all('SELECT COALESCE(turn_number, 0) AS turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return Number(row?.turn_number) || 0;
}

// Map armyId -> { salary, upkeep, installments, total }.
async function loadArmyObligations(simulationId, stateId) {
  const turn = await loadSimulationTurn(simulationId);
  const costs = await estimateArmyTurnCosts(simulationId, stateId);
  const installments = await sumArmyDueInstallments(stateId, turn + 1);
  const armyIds = new Set([...costs.keys(), ...installments.keys()]);
  const obligations = new Map();
  armyIds.forEach((armyId) => {
    const salary = roundCents(costs.get(armyId)?.salary ?? 0);
    const upkeep = roundCents(costs.get(armyId)?.upkeep ?? 0);
    const due = roundCents(installments.get(armyId) ?? 0);
    obligations.set(armyId, { salary, upkeep, installments: due, total: roundCents(salary + upkeep + due) });
  });
  return obligations;
}

const EMPTY_OBLIGATIONS = Object.freeze({ salary: 0, upkeep: 0, installments: 0, total: 0 });

async function loadArmyObligation(simulationId, stateId, armyId) {
  return (await loadArmyObligations(simulationId, stateId)).get(Number(armyId)) ?? EMPTY_OBLIGATIONS;
}

export { EMPTY_OBLIGATIONS, loadArmyObligation, loadArmyObligations, loadSimulationTurn };
