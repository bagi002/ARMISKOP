import { all, run } from '../../config/database.js';
import { resolveUnificationPlayerControl, scaleMergedArmyShares } from '../../../../shared/diplomacy/index.js';
import { invalidatePhaseCache } from '../cache/phaseCache.js';
import { listArmyShares, saveArmyShares } from '../armyBudget/armyBudgetPotRepository.js';
import { syncSimulationCities } from '../simulationCitySeedRepository.js';
import { findSimulationMap, saveMapOwnership } from '../simulationMapRepository.js';
import { syncStatePots } from '../simulationStateBudgetPotRepository.js';
import { mergeStateAgreements } from './stateMergeAgreementsRepository.js';
import { mergeStateInstitutions } from './stateMergeInstitutionsRepository.js';

// Tvrdo spajanje (REQ-SW-643), unutar transakcije pozivaoca. Red pripojene drzave ostaje samo za istoriju:
// absorbed_into_state_id ga izbacuje iz svih lista igrivih drzava. Sastav i sheme gradova se ne diraju.
async function moveMap(simulationId, { host, absorbed }) {
  const map = await findSimulationMap(simulationId);
  if (!map) return;
  const replace = (owner) => (owner !== null && owner !== undefined && Number(owner) === absorbed.id ? host.id : owner);
  map.holders = map.holders.map(replace);
  map.officials = map.officials.map(replace);
  await saveMapOwnership(map);
}

async function moveBudget({ host, absorbed }) {
  await syncStatePots(host.id);
  await syncStatePots(absorbed.id);
  await run(
    `INSERT INTO simulation_state_budget_pots (state_id, category, balance)
     SELECT ?, category, balance FROM simulation_state_budget_pots WHERE state_id = ?
     ON CONFLICT (state_id, category) DO UPDATE SET balance = balance + excluded.balance;`,
    [host.id, absorbed.id]
  );
  await run('UPDATE simulation_state_budget_pots SET balance = 0 WHERE state_id = ?;', [absorbed.id]);
  const [source] = await all('SELECT starting_budget FROM simulation_states WHERE id = ?;', [absorbed.id]);
  await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [Number(source.starting_budget), host.id]);
  await run('UPDATE simulation_states SET starting_budget = 0 WHERE id = ?;', [absorbed.id]);
  await syncStatePots(host.id);
}

async function moveArmies(simulationId, { host, absorbed }) {
  const incoming = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND state_id = ?;', [simulationId, absorbed.id]);
  if (!incoming.length) return;
  const hostShares = await listArmyShares(host.id);
  const ownShares = await listArmyShares(absorbed.id);
  await run('UPDATE simulation_armies SET state_id = ? WHERE simulation_id = ? AND state_id = ?;', [host.id, simulationId, absorbed.id]);
  await run('UPDATE simulation_army_budget_pots SET state_id = ? WHERE state_id = ?;', [host.id, absorbed.id]);
  await run('UPDATE simulation_army_budget_shares SET state_id = ? WHERE state_id = ?;', [host.id, absorbed.id]);
  await saveArmyShares(host.id, [
    ...scaleMergedArmyShares(hostShares, host.territoryKm2, absorbed.territoryKm2),
    ...scaleMergedArmyShares(ownShares, absorbed.territoryKm2, host.territoryKm2)
  ]);
}

async function moveOwnedRows(simulationId, { host, absorbed }) {
  await run('UPDATE simulation_air_bases SET state_id = ? WHERE simulation_id = ? AND state_id = ?;', [host.id, simulationId, absorbed.id]);
  await run('UPDATE simulation_cities SET state_id = ?, is_capital = 0 WHERE simulation_id = ? AND state_id = ?;', [host.id, simulationId, absorbed.id]);
  await run(
    `UPDATE simulation_states SET territories = territories + ?, cities_seeded = 1 WHERE id = ?;`,
    [absorbed.territoryKm2, host.id]
  );
}

async function clearHostAiMandates(hostId) {
  // Igrac preuzima bivsu AI drzavu: gasi Full AI (REQ-SW-695).
  await run('UPDATE simulation_mandates SET enabled = 0 WHERE state_id = ?;', [hostId]);
}

async function transferPlayerControl({ host, absorbed }) {
  const decision = resolveUnificationPlayerControl({
    hostPlayerId: host.playerId ?? null,
    absorbedPlayerId: absorbed.playerId ?? null
  });
  if (decision.hostPlayerId != null) {
    await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [decision.hostPlayerId, host.id]);
  } else {
    await run('UPDATE simulation_states SET player_id = NULL WHERE id = ?;', [host.id]);
  }
  if (decision.clearHostAi) {
    await clearHostAiMandates(host.id);
  }
  return decision;
}

async function retireState(simulationId, { host, absorbed }) {
  await run(
    `UPDATE simulation_states SET absorbed_into_state_id = ?, player_id = NULL, territories = 0, cities_seeded = 1,
       war_plan_target_id = NULL, war_plan_ready_turn = NULL
     WHERE id = ?;`,
    [host.id, absorbed.id]
  );
  await run(
    `UPDATE simulation_states SET war_plan_target_id = NULL, war_plan_ready_turn = NULL
     WHERE simulation_id = ? AND war_plan_target_id = ?;`,
    [simulationId, absorbed.id]
  );
}

async function mergeStates(simulationId, merge) {
  await moveMap(simulationId, merge);
  await moveBudget(merge);
  await moveArmies(simulationId, merge);
  await moveOwnedRows(simulationId, merge);
  await mergeStateAgreements(simulationId, merge);
  await mergeStateInstitutions(simulationId, merge);
  await transferPlayerControl(merge);
  await retireState(simulationId, merge);
  await syncSimulationCities(simulationId);
  invalidatePhaseCache();
}

export { mergeStates };
