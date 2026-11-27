import { all } from '../../config/database.js';
import { generalPost } from '../../../../shared/government/index.js';
import { resolveCityOfficialStateId } from '../../models/simulationCityOccupationModel.js';
import { loadMovementRelations } from '../movement/movementRelationsRepository.js';
import { listMovementCities, loadMovementMap, resolveArmyBaseCell } from '../movement/unitPositionRepository.js';
import { listAirBases } from '../airBases/airBaseRepository.js';
import { loadBattleRules } from '../contactBattles/battleRulesRepository.js';
import { listArmyGoals } from '../general/generalGoalRepository.js';
import { cachedInPhase } from '../cache/phaseCache.js';
import { listRelationRows } from '../diplomacy/relationRepository.js';
import { loadLatestArmyPoints } from '../premier/premierWarRepository.js';
import { loadWarPlan } from '../premier/warPlanRepository.js';

// Stanje drzave za planere ministra odbrane (REQ-SW-404..408, REQ-SW-474, REQ-SW-475): mapa, ratovi, gradovi, baze,
// vojni poeni, rat u pripremi, odnosi (mirna prijetnja za baze) i vojske sa ciljevima.
// Mapa, gradovi, imena, pravila i odnosi se kesiraju u fazi (REQ-SW-476).

function relationLookup(rows) {
  const values = new Map();
  rows.forEach((row) => {
    values.set(`${row.stateAId}:${row.stateBId}`, row.value);
    values.set(`${row.stateBId}:${row.stateAId}`, row.value);
  });
  return (left, right) => values.get(`${left}:${right}`) ?? 0;
}

async function loadAggressorTargets(simulationId, stateId) {
  const rows = await all(
    `SELECT DISTINCT other.state_id FROM simulation_war_participants own
     INNER JOIN simulation_wars w ON w.id = own.war_id AND w.status = 'active'
     INNER JOIN simulation_war_participants other ON other.war_id = own.war_id AND other.side <> own.side
     WHERE own.simulation_id = ? AND own.state_id = ? AND own.side = 'A' AND own.status = 'active'
       AND other.status = 'active' AND other.state_id IS NOT NULL;`,
    [simulationId, stateId]
  );
  return new Set(rows.map((row) => Number(row.state_id)));
}

// Ljudstvo jedinica po drzavi vojske, za odnos snaga ministra (REQ-SW-505).
async function loadArmyPersonnel(simulationId) {
  const rows = await all(
    `SELECT a.state_id, SUM(g.personnel) AS personnel FROM simulation_army_groups g
     INNER JOIN simulation_armies a ON a.id = g.army_id
     WHERE g.simulation_id = ? AND g.group_type = 'unit' AND COALESCE(g.is_default, 0) = 0 GROUP BY a.state_id;`,
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.state_id), Number(row.personnel) || 0]));
}

async function loadGeneralTouched(stateId) {
  const rows = await all("SELECT DISTINCT army_id FROM simulation_mandates WHERE state_id = ? AND army_id IS NOT NULL AND option_key LIKE 'general.%';", [stateId]);
  return new Set(rows.map((row) => Number(row.army_id)));
}

async function loadDefenseArmies(simulationId, stateId, context, cityRows, ownStates) {
  const rows = await all('SELECT id, state_id, name, base_city_id FROM simulation_armies WHERE simulation_id = ? AND state_id = ? ORDER BY id ASC;', [simulationId, stateId]);
  const touched = await loadGeneralTouched(stateId);
  const armies = [];
  for (const row of rows) {
    armies.push({
      armyId: Number(row.id), name: row.name, post: generalPost(row.id), generalTouched: touched.has(Number(row.id)),
      baseCell: context ? resolveArmyBaseCell(row, cityRows, [...ownStates], context.holderByCell) : null,
      goals: await listArmyGoals(row.id)
    });
  }
  return armies;
}

// null za UN ili nepostojecu drzavu; bez mapu world ima prazne celije.
async function loadDefenseWorld(simulationId, stateId) {
  const [state] = await all('SELECT id, name, COALESCE(is_un_entity, 0) AS is_un FROM simulation_states WHERE simulation_id = ? AND id = ?;', [simulationId, stateId]);
  if (!state || Number(state.is_un) === 1) return null;
  const movement = await loadMovementRelations(simulationId);
  const context = await cachedInPhase(`movementMap:${simulationId}`, () => loadMovementMap(simulationId));
  const holderByCell = context?.holderByCell ?? new Map();
  const ownStates = new Set((movement.relations.ownStates[String(stateId)] ?? [Number(stateId)]).map(Number));
  const cityRows = await cachedInPhase(`movementCities:${simulationId}`, () => listMovementCities(simulationId));
  const stateRows = await cachedInPhase(`stateNames:${simulationId}`, () => all('SELECT id, name FROM simulation_states WHERE simulation_id = ?;', [simulationId]));
  const rules = await cachedInPhase(`battleRules:${simulationId}`, () => loadBattleRules(simulationId));
  const relationOf = await cachedInPhase(`relationOf:${simulationId}`, async () => relationLookup(await listRelationRows(simulationId)));
  return {
    simulationId, stateId: Number(stateId), stateName: state.name, hasMap: Boolean(context),
    stateNames: new Map(stateRows.map((row) => [Number(row.id), row.name])),
    grid: context?.grid ?? null, holderByCell, ownStates,
    enemies: new Set((movement.relations.enemies[String(stateId)] ?? []).map(Number)),
    aggressorAgainst: await loadAggressorTargets(simulationId, stateId),
    armyPoints: await cachedInPhase(`armyPoints:${simulationId}`, () => loadLatestArmyPoints(simulationId)),
    armyPersonnel: await cachedInPhase(`armyPersonnel:${simulationId}`, () => loadArmyPersonnel(simulationId)),
    warPlan: await loadWarPlan(stateId),
    relationOf,
    cities: context ? cityRows.map((city) => {
      const holder = holderByCell.get(Number(city.map_cell));
      return {
        id: Number(city.id), name: city.name, cell: Number(city.map_cell), holderStateId: holder === undefined ? null : Number(holder),
        officialStateId: resolveCityOfficialStateId(context.map, { cell: city.map_cell })
      };
    }) : [],
    airBases: await listAirBases(simulationId),
    airBaseRadiusKm: Number(rules.airBaseRadiusKm) || 0,
    armies: await loadDefenseArmies(simulationId, stateId, context, cityRows, ownStates)
  };
}

async function listSimulationArmyNames(simulationId) {
  const rows = await all('SELECT name FROM simulation_armies WHERE simulation_id = ?;', [simulationId]);
  return rows.map((row) => row.name);
}

export { listSimulationArmyNames, loadDefenseWorld };
