import { all, run } from '../config/database.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { resolveExtraWearMonths, resolveStackReadiness, resolveStackUpkeep } from '../../../shared/weapons/armyReadinessPolicy.js';
import { resolveGroupZone, resolveGroupZones } from '../../../shared/weapons/armyReserveGroups.js';
import { attachStackPayers } from './alliedDeployment/deploymentPayerRepository.js';
import { ARMY_WEAPON_STACK_COLUMNS } from './simulationArmyStructureShared.js';
import { findMergeableWeaponStack, resolveStackMergeSignature } from './simulationArmyStructureWriteHelpers.js';
import { completeFormationTransitions } from './simulationArmyFormationRepository.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { resolveWeaponPrice } from '../models/weaponPricingPolicy.js';
import { scaleByBonus } from '../../../shared/government/index.js';
import { bonusesOf, loadSimulationGovernmentBonuses, loadStateGovernmentBonuses } from './simulationGovernmentBonusRepository.js';
import {
  chargeSoldierSalaries,
  estimateArmySoldierSalaries,
  estimateStateSoldierSalary,
  sumByState
} from './simulationArmySalaryRepository.js';
import { applyAutoRefillTurn } from './simulationArmyRefillRepository.js';
import { sendSimulationExcessToReserve } from './simulationArmyExcessRepository.js';
import { loadTechnologyEffects } from './science/technologyRepository.js';
import { cachedTurnLoad } from '../config/turnReadCache.js';

function listGroupZonesBySimulation(simulationId) {
  return cachedTurnLoad(`groupZones:${simulationId}`, () => readGroupZonesBySimulation(simulationId));
}

async function readGroupZonesBySimulation(simulationId) {
  const groupRows = await all(
    `SELECT id, army_id, parent_group_id, is_default, formation_status, formation_ready_turn
     FROM simulation_army_groups WHERE simulation_id = ?;`,
    [simulationId]
  );
  return resolveGroupZones(groupRows);
}

// Sa stateId se citaju samo stekovi te drzave. CROSS JOIN i +a.state_id drze isti plan upita, pa redovi drzave stizu
// istim redom kao u citanju cijele simulacije i zbirovi (decimale) ostaju isti (REQ-SW-793).
// payer_* : ko placa odrzavanje; za jedinicu poslatu savezniku to je posiljalac (REQ-SW-939).
async function listStackRowsWithOwner(simulationId, stateId = null) {
  return attachStackPayers(simulationId, await readStackRows(simulationId, stateId), stateId, readStackRows);
}

async function readStackRows(simulationId, stateId = null) {
  return all(
    `SELECT ${ARMY_WEAPON_STACK_COLUMNS.split(',').map((column) => `s.${column.trim()}`).join(', ')}, a.state_id, a.name AS army_name
     FROM simulation_army_weapon_stacks s
     CROSS JOIN simulation_armies a ON a.id = s.army_id
     WHERE s.simulation_id = ? AND s.quantity > 0${stateId === null ? '' : ' AND +a.state_id = ?'};`,
    stateId === null ? [simulationId] : [simulationId, Number(stateId)]
  );
}

// Logisticar u vladi drzave smanjuje odrzavanje (REQ-SW-308). Map armyId -> { stateId, amount } (REQ-SW-383).
// Vojna tehnika države koja plaća dodatno snižava održavanje (REQ-SW-1698).
function sumUpkeepByArmy(stackRows, bonusMap, effectsOf) {
  const byArmy = new Map();
  for (const row of stackRows) {
    const armyId = Number(row.payer_army_id);
    const price = resolveWeaponPrice({ category: row.category, attack: row.attack, defense: row.defense, health: row.health });
    const upkeep = resolveStackUpkeep({ price, quantity: row.quantity }, row.readiness);
    const entry = byArmy.get(armyId) ?? { stateId: Number(row.payer_state_id), amount: 0 };
    entry.amount += upkeep;
    byArmy.set(armyId, entry);
  }
  byArmy.forEach((entry) => {
    entry.amount = scaleByBonus(entry.amount, bonusesOf(bonusMap, entry.stateId), 'armyUpkeep') * effectsOf(entry.stateId).armyCostFactor;
  });
  return byArmy;
}

async function listStackRowsWithReadiness(simulationId, stateId = null) {
  const zones = await listGroupZonesBySimulation(simulationId);
  return (await listStackRowsWithOwner(simulationId, stateId)).map((row) => ({
    ...row,
    readiness: resolveStackReadiness(resolveGroupZone(zones, row.group_id), row.transit_kind)
  }));
}

function estimateArmyUpkeeps(simulationId, stateId) {
  return cachedTurnLoad(`armyUpkeeps:${simulationId}:${Number(stateId)}`, () => readArmyUpkeeps(simulationId, stateId));
}

async function readArmyUpkeeps(simulationId, stateId) {
  const rows = await listStackRowsWithReadiness(simulationId, stateId);
  const bonusMap = new Map([[Number(stateId), await loadStateGovernmentBonuses(stateId)]]);
  return sumUpkeepByArmy(rows, bonusMap, await loadTechnologyEffects(simulationId));
}

async function estimateStateArmyUpkeep(simulationId, stateId) {
  return sumByState(await estimateArmyUpkeeps(simulationId, stateId)).get(Number(stateId)) ?? 0;
}

// Odrzavanje se placa pri obracunu poteza (budzet moze otici u minus) i knjizi kao rashod drzave i vojske.
async function chargeArmyUpkeep(stackRows, bonusMap, effectsOf) {
  const byArmy = sumUpkeepByArmy(stackRows, bonusMap, effectsOf);
  for (const [armyId, { stateId, amount: upkeep }] of byArmy) {
    const amount = Math.round(upkeep * 100) / 100;
    if (amount <= 0) continue;
    await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ?;', [amount, stateId]);
    await recordStateExpense(stateId, STATE_EXPENSE.ARMY_UPKEEP, amount, { armyId });
  }
  return sumByState(byArmy);
}

// Rezerva stari 50% brze, rezervni sastav 10% brze (dodatni meseci istrosenosti).
async function addZoneWear(stackRows, elapsedMonths) {
  for (const row of stackRows) {
    const extra = resolveExtraWearMonths(row.readiness, elapsedMonths);
    if (extra <= 0) continue;
    await run(
      'UPDATE simulation_army_weapon_stacks SET reserve_wear_months = COALESCE(reserve_wear_months, 0) + ? WHERE id = ?;',
      [extra, row.id]
    );
  }
}

// Zavrseno prebacivanje: stack ostaje u svojoj grupi bez oznake i spaja se sa identicnim stackom.
async function completeReserveTransits(stackRows, simulationId, nextTurnNumber) {
  const finished = stackRows.filter((row) => row.transit_kind && Number(row.transit_ready_turn) <= nextTurnNumber);
  for (const row of finished) {
    const settled = { ...row, transit_kind: null, transit_ready_turn: null };
    const twin = await findMergeableWeaponStack(
      simulationId, Number(row.army_id), Number(row.group_id), resolveStackMergeSignature(settled), Number(row.id)
    );
    if (twin) {
      await run('UPDATE simulation_army_weapon_stacks SET quantity = quantity + ? WHERE id = ?;', [Number(row.quantity), twin.id]);
      await run('DELETE FROM simulation_army_weapon_stacks WHERE id = ?;', [row.id]);
    } else {
      await run('UPDATE simulation_army_weapon_stacks SET transit_kind = NULL, transit_ready_turn = NULL WHERE id = ?;', [row.id]);
    }
  }
  return finished.length;
}

async function estimateStateSoldierSalaries(simulationId, stateId) {
  return estimateStateSoldierSalary(simulationId, stateId, await listGroupZonesBySimulation(simulationId));
}

// Obaveze vojski drzave za sledeci obracun: Map armyId -> { salary, upkeep } (REQ-SW-384).
async function estimateArmyTurnCosts(simulationId, stateId) {
  const salaries = await estimateArmySoldierSalaries(simulationId, stateId, await listGroupZonesBySimulation(simulationId));
  const upkeeps = await estimateArmyUpkeeps(simulationId, stateId);
  const costs = new Map();
  const entryOf = (armyId) => costs.get(armyId) ?? costs.set(armyId, { salary: 0, upkeep: 0 }).get(armyId);
  salaries.forEach(({ amount }, armyId) => { entryOf(armyId).salary = amount; });
  upkeeps.forEach(({ amount }, armyId) => { entryOf(armyId).upkeep = amount; });
  return costs;
}

// Korak obracuna poteza (REQ-SW-266..268, REQ-SW-320, REQ-SW-323): odrzavanje i plate, brze starenje,
// kraj prebacivanja stackova i jedinica, zatim automatska popuna iz Rezerve.
async function applyArmyReadinessTurnMutations(simulationId, nextTurnNumber, elapsedMonths) {
  const stackRows = await listStackRowsWithReadiness(simulationId);
  const upkeepByState = await chargeArmyUpkeep(
    stackRows, await loadSimulationGovernmentBonuses(simulationId), await loadTechnologyEffects(simulationId)
  );
  const salaryByState = await chargeSoldierSalaries(simulationId, await listGroupZonesBySimulation(simulationId));
  await addZoneWear(stackRows, elapsedMonths);
  const completedTransits = await completeReserveTransits(stackRows, simulationId, nextTurnNumber);
  const completedFormations = await completeFormationTransitions(simulationId, nextTurnNumber);
  // Jedinice sa manje naoruzanih vojnika nego sto tablica trazi salju visak u Rezervu (REQ-SW-345).
  await sendSimulationExcessToReserve(simulationId);
  await applyAutoRefillTurn(simulationId);
  return { upkeepByState, salaryByState, completedTransits, completedFormations };
}

export {
  applyArmyReadinessTurnMutations,
  estimateArmyTurnCosts,
  estimateStateArmyUpkeep,
  estimateStateSoldierSalaries,
  listGroupZonesBySimulation,
  listStackRowsWithReadiness
};
