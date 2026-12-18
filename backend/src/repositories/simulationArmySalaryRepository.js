import { all, run } from '../config/database.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { ARMY_ZONE, resolveGroupZone } from '../../../shared/weapons/armyReserveGroups.js';
import { resolveSoldierSalary } from '../../../shared/weapons/unitFormationPolicy.js';
import { loadDeploymentPayers } from './alliedDeployment/alliedDeploymentRepository.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';

// Plate vojnika (REQ-SW-320): aktivna jedinica puna plata, rezervni sastav 20%; zona Rezerve nema ljude.
// Plata se placa iz budzeta vojske kojoj jedinica pripada (REQ-SW-383); jedinicu poslatu savezniku i dalje
// placa vojska posiljaoca (REQ-SW-939).
async function listStaffedUnits(simulationId) {
  const units = await all(
    `SELECT g.id, g.personnel, g.army_id, a.state_id FROM simulation_army_groups g
     INNER JOIN simulation_armies a ON a.id = g.army_id
     WHERE g.simulation_id = ? AND g.personnel > 0;`,
    [simulationId]
  );
  const payers = await loadDeploymentPayers(simulationId);
  if (!payers.size) return units;
  return units.map((unit) => {
    const payer = payers.get(Number(unit.id));
    return payer ? { ...unit, army_id: payer.armyId, state_id: payer.stateId } : unit;
  });
}

// Map armyId -> { stateId, amount }.
function sumSalaryByArmy(units, zones) {
  const byArmy = new Map();
  for (const unit of units) {
    const zone = resolveGroupZone(zones, unit.id).zone;
    if (zone === ARMY_ZONE.RESERVE) continue;
    const salary = resolveSoldierSalary(unit.personnel, zone === ARMY_ZONE.FORMATION);
    const armyId = Number(unit.army_id);
    const entry = byArmy.get(armyId) ?? { stateId: Number(unit.state_id), amount: 0 };
    entry.amount += salary;
    byArmy.set(armyId, entry);
  }
  return byArmy;
}

function sumByState(byArmy) {
  const byState = new Map();
  byArmy.forEach(({ stateId, amount }) => byState.set(stateId, (byState.get(stateId) ?? 0) + amount));
  return byState;
}

async function estimateArmySoldierSalaries(simulationId, stateId, zones) {
  const units = (await listStaffedUnits(simulationId)).filter((unit) => Number(unit.state_id) === Number(stateId));
  return sumSalaryByArmy(units, zones);
}

async function estimateStateSoldierSalary(simulationId, stateId, zones) {
  return sumByState(await estimateArmySoldierSalaries(simulationId, stateId, zones)).get(Number(stateId)) ?? 0;
}

// Placa se pri obracunu poteza i kada budzet ode u minus, kao odrzavanje naoruzanja.
async function chargeSoldierSalaries(simulationId, zones) {
  const byArmy = sumSalaryByArmy(await listStaffedUnits(simulationId), zones);
  for (const [armyId, { stateId, amount: salary }] of byArmy) {
    const amount = Math.round(salary * 100) / 100;
    if (amount <= 0) continue;
    await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ?;', [amount, stateId]);
    await recordStateExpense(stateId, STATE_EXPENSE.SOLDIER_SALARY, amount, { armyId });
  }
  return sumByState(byArmy);
}

export { chargeSoldierSalaries, estimateArmySoldierSalaries, estimateStateSoldierSalary, sumByState };
