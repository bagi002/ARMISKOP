import { normalizeGameMode } from '../../../shared/game/gameModes.js';
import { armyPointsSql } from '../../../shared/weapons/weaponPoints.js';
import { all } from '../config/database.js';
import { normalizeArmyRow } from '../models/armyModel.js';
import { normalizeStateBudgetTransferRow } from '../models/stateBudgetTransferModel.js';
import {
  enrichStatesWithArmyStats,
  enrichStatesWithConfederations,
  normalizeSimulationRow,
  normalizeStateRow
} from '../models/simulationModel.js';
import { listSimulations } from './simulationListRepository.js';
import { getSimulationUnSnapshot } from './simulationUnReadRepository.js';
import { listSimulationMarketWeaponSnapshots } from './simulationMarketReadRepository.js';
import { listSimulationStateBudgetTransferRows } from './simulationStateBudgetTransferReadRepository.js';
import { loadStateEconomySnapshots } from './simulationStateIncomeRepository.js';
import { listSimulationPlayers } from './simulationPlayerRepository.js';
import { budgetPotsColumn } from '../models/stateBudgetPotsModel.js';
import { armyFormationSoldiersSql, armySoldiersSql } from './simulationArmySoldiersSql.js';
import { listNationalities } from './nationality/nationalityCatalogRepository.js';
import { loadFullyAiGovernedByStateId } from './government/mandateRepository.js';
import { loadExileStateIdSet } from './exile/exileVisibilityRepository.js';

const EMPTY_STATE_ECONOMY = { population: 0, turnIncome: 0, gdpPerCapita: null };

async function getSimulationById(simulationId) {
  const [simulationRow] = await all(
    `
      SELECT id, name, start_year, current_year, current_month, turn_number, mode, created_at, map_name
      FROM simulations
      WHERE id = ?;
    `,
    [simulationId]
  );

  if (!simulationRow) {
    return null;
  }

  const stateRows = await all(
    `
      SELECT id, simulation_id, name, starting_budget, territories, is_confederation, color, player_id, nationality_id,
        ${budgetPotsColumn('simulation_states.id')}
      FROM simulation_states
      WHERE simulation_id = ? AND is_un_entity = 0 AND absorbed_into_state_id IS NULL
      ORDER BY id ASC;
    `,
    [simulationId]
  );

  const membershipRows = await all(
    `
      SELECT
        scm.confederation_state_id,
        scm.member_state_id,
        scm.contribution_percent,
        member_state.name AS member_name
      FROM simulation_confederation_members scm
      INNER JOIN simulation_states AS member_state
        ON member_state.id = scm.member_state_id
      WHERE scm.simulation_id = ?
      ORDER BY scm.confederation_state_id ASC, member_state.name ASC;
    `,
    [simulationId]
  );

  const stateBudgetTransferRows = await listSimulationStateBudgetTransferRows(simulationId);
  const normalizedStates = stateRows.map((row) => ({
    ...normalizeStateRow(row),
    playerId: row.player_id === null || row.player_id === undefined ? null : Number(row.player_id)
  }));
  const stateBudgetTransfers = stateBudgetTransferRows.map(normalizeStateBudgetTransferRow);
  const { marketWeapons, withdrawnMarketWeapons } = await listSimulationMarketWeaponSnapshots(simulationId);
  const armyRows = await all(
    `
      SELECT
        sa.id,
        sa.simulation_id,
        sa.state_id,
        sa.name,
        COALESCE(aws.points, 0) AS points,
        COALESCE(aws.small_arms_count, 0) AS small_arms_count,
        COALESCE((SELECT SUM(g.personnel) FROM simulation_army_groups g WHERE g.army_id = sa.id), 0) AS personnel,
        ${armySoldiersSql('sa.id')} AS soldiers,
        ${armyFormationSoldiersSql('sa.id')} AS formation_soldiers,
        COALESCE(aws.armored_vehicle_count, 0) AS armored_vehicle_count,
        COALESCE(aws.artillery_count, 0) AS artillery_count,
        COALESCE(aws.tank_count, 0) AS tank_count,
        COALESCE(aws.pvo_count, 0) AS pvo_count,
        COALESCE(aws.helicopter_count, 0) AS helicopter_count,
        COALESCE(aws.airplane_count, 0) AS airplane_count,
        sa.created_at,
        owner_state.name AS state_name
      FROM simulation_armies sa
      INNER JOIN simulation_states owner_state
        ON owner_state.id = sa.state_id
      LEFT JOIN (
        SELECT
          simulation_id,
          army_id,
          SUM(${armyPointsSql()} * quantity) AS points,
          SUM(CASE WHEN category = 'small_arms' THEN quantity ELSE 0 END) AS small_arms_count,
          SUM(CASE WHEN category = 'armored_vehicles' THEN quantity ELSE 0 END) AS armored_vehicle_count,
          SUM(CASE WHEN category = 'artillery' THEN quantity ELSE 0 END) AS artillery_count,
          SUM(CASE WHEN category = 'tanks' THEN quantity ELSE 0 END) AS tank_count,
          SUM(CASE WHEN category = 'pvo' THEN quantity ELSE 0 END) AS pvo_count,
          SUM(CASE WHEN category = 'helicopters' THEN quantity ELSE 0 END) AS helicopter_count,
          SUM(CASE WHEN category = 'aircraft' THEN quantity ELSE 0 END) AS airplane_count
        FROM simulation_army_weapon_stacks
        GROUP BY simulation_id, army_id
      ) aws
        ON aws.simulation_id = sa.simulation_id
        AND aws.army_id = sa.id
      WHERE sa.simulation_id = ?
      ORDER BY sa.id ASC;
    `,
    [simulationId]
  );
  const armies = armyRows.map(normalizeArmyRow);
  const statesWithArmyStats = enrichStatesWithArmyStats(normalizedStates, armies);
  const economyByState = await loadStateEconomySnapshots(simulationId);
  const aiGovernedByState = await loadFullyAiGovernedByStateId(simulationId);
  // isExile: po njemu tabela država skriva tuđu vladu u egzilu u Samostalnoj i Mrežnoj igri (REQ-SW-1142).
  const exileStateIds = await loadExileStateIdSet(simulationId);
  const states = enrichStatesWithConfederations(statesWithArmyStats, membershipRows)
    .map((state) => ({
      ...state,
      ...(economyByState.get(Number(state.id)) ?? EMPTY_STATE_ECONOMY),
      aiGoverned: aiGovernedByState.get(Number(state.id)) === true,
      isExile: exileStateIds.has(Number(state.id))
    }));
  const unOrganization = await getSimulationUnSnapshot(simulationId);
  const [mapRow] = await all('SELECT 1 AS present FROM simulation_maps WHERE simulation_id = ?;', [simulationId]);

  return {
    ...normalizeSimulationRow(
      simulationRow,
      states,
      marketWeapons,
      armies,
      stateBudgetTransfers,
      withdrawnMarketWeapons,
      unOrganization
    ),
    hasMap: Boolean(mapRow),
    mapName: simulationRow.map_name ?? null,
    mode: normalizeGameMode(simulationRow.mode),
    nationalities: await listNationalities(simulationId),
    players: await listSimulationPlayers(simulationId)
  };
}

async function findSimulationById(simulationId) {
  return getSimulationById(simulationId);
}

// Lista partija je u simulationListRepository.js (REQ-SW-584).
export { findSimulationById, listSimulations };
