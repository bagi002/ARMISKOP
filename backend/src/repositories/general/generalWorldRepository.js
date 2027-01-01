import { all } from '../../config/database.js';
import {
  createCellAccess, isBaseBound, resolveEnemyStates, resolveOwnStates
} from '../../../../shared/movement/index.js';
import { resolveGroupZone, resolveGroupZones } from '../../../../shared/weapons/armyReserveGroups.js';
import { resolveCityOfficialStateId } from '../../models/simulationCityOccupationModel.js';
import { parseOrder, resolveArmyBaseCell } from '../movement/unitPositionRepository.js';
import { resolveSideStrengths } from '../contactBattles/contactBattleEndRepository.js';
import { loadRelationLookup } from '../diplomacy/relationRepository.js';
import { listArmyGoals } from './generalGoalRepository.js';
import { resolveUnMandateAccess } from '../un/unMandateEnemyRepository.js';
import {
  loadEngagements,
  loadGroupCategories,
  loadGroupStrengths,
  loadSharedGroupRows,
  loadSharedMovement
} from './generalWorldShared.js';
import { loadMemberGarrisonStance, loadSecessionMilitaryPressure } from '../../services/confederation/confederationSecessionMilitaryService.js';
import { loadGuerrillaWorld } from './generalGuerrillaWorld.js';
import { loadInsurgencyWorld } from './generalInsurgencyWorld.js';
import { loadReclaimArmament } from '../../services/government/reclaimArmamentService.js';
import { loadBudgetDecision } from '../premier/budgetDecisionRepository.js';
import { loadUnRiskCities } from '../un/unRiskCityRepository.js';

// Svijet planera generala (REQ-SW-391..394): mapa, jedinice sa snagom i naredjenjima, bitke vojske i ciljevi.
// Skupi dijeljeni citanja idu kroz phase cache (REQ-SW-476/562).

function toUnit(row, zones, strengths, engagedByGroup, categories) {
  const zone = resolveGroupZone(zones, row.id);
  return {
    id: Number(row.id), armyId: Number(row.army_id), stateId: Number(row.state_id), name: row.name,
    parentId: row.parent_group_id === null ? null : Number(row.parent_group_id), unitType: row.unit_type,
    cell: row.map_cell === null ? null : Number(row.map_cell), strength: strengths.get(Number(row.id)) ?? 0,
    personnel: Number(row.personnel) || 0, categories: categories.get(Number(row.id)) ?? {},
    order: parseOrder(row.map_order), engagedBattleId: engagedByGroup.get(Number(row.id)) ?? null,
    zone: zone.zone, phase: zone.phase, formationOwnerId: zone.ownerGroupId, baseBound: isBaseBound(row.unit_type)
  };
}

// Kalendarski mjesec simulacije (godina * 12 + mjesec) za povremenu reorganizaciju (REQ-SW-834).
async function loadMonthIndex(simulationId) {
  const [row] = await all('SELECT current_year, current_month FROM simulations WHERE id = ?;', [simulationId]);
  return row?.current_year ? Number(row.current_year) * 12 + Number(row.current_month ?? 1) - 1 : null;
}

async function loadArmyBattles(armyId, engagements, rules) {
  const ownByBattle = new Map();
  engagements.filter((entry) => entry.armyId === armyId).forEach((entry) => {
    if (!ownByBattle.has(entry.battleId)) ownByBattle.set(entry.battleId, { side: entry.side, groupIds: [] });
    ownByBattle.get(entry.battleId).groupIds.push(entry.groupId);
  });
  if (!ownByBattle.size) return [];
  const battleIds = [...ownByBattle.keys()];
  const placeholders = battleIds.map(() => '?').join(', ');
  const battleRows = await all(
    `SELECT * FROM simulation_battles WHERE id IN (${placeholders}) AND status = 'active';`,
    battleIds
  );
  const battles = [];
  for (const row of battleRows) {
    const own = ownByBattle.get(Number(row.id));
    if (!own || row.map_center_cell === null || row.map_center_cell === undefined) continue;
    const strengths = await resolveSideStrengths(Number(row.id));
    const isAttacker = own.side === 'attacker';
    battles.push({
      id: Number(row.id), name: row.name, cell: Number(row.map_center_cell),
      ourStrength: isAttacker ? strengths.attacker : strengths.defender,
      enemyStrength: isAttacker ? strengths.defender : strengths.attacker,
      ourReference: Number(isAttacker ? row.ref_attacker_points : row.ref_defender_points) || 0,
      breakRatio: isAttacker ? rules.attackerBreakRatio : rules.defenderBreakRatio,
      armyUnitIds: own.groupIds
    });
  }
  return battles;
}

function countCells(holderByCell) {
  const counts = new Map();
  holderByCell.forEach((holder) => counts.set(Number(holder), (counts.get(Number(holder)) ?? 0) + 1));
  return counts;
}

async function countStateArmies(simulationId, stateId) {
  const [row] = await all('SELECT COUNT(*) AS total FROM simulation_armies WHERE simulation_id = ? AND state_id = ? AND is_allied_deployment = 0;', [simulationId, stateId]);
  return Number(row?.total) || 1;
}

// null kada simulacija nema mapu ili vojska ne postoji.
async function loadGeneralWorld(simulationId, armyId) {
  const [army] = await all('SELECT id, state_id, base_city_id, name FROM simulation_armies WHERE simulation_id = ? AND id = ?;', [simulationId, armyId]);
  if (!army) return null;
  const shared = await loadSharedMovement(simulationId);
  if (!shared.context) return null;
  const stateId = Number(army.state_id);
  const rows = await loadSharedGroupRows(simulationId);
  const zones = resolveGroupZones(rows);
  const strengths = await loadGroupStrengths(simulationId);
  const engagements = await loadEngagements(simulationId);
  const engagedByGroup = new Map(engagements.map((entry) => [entry.groupId, entry.battleId]));
  const categories = await loadGroupCategories(simulationId);
  const units = rows.filter((row) => row.group_type === 'unit' && Number(row.is_default) !== 1 && row.map_cell !== null)
    .map((row) => toUnit(row, zones, strengths, engagedByGroup, categories));
  const { movement, context, cityRows, rules, airBases, stateNames } = shared;
  let relations = movement.relations;
  let enemyStates = resolveEnemyStates(movement.relations, stateId);
  const [stateRow] = await all('SELECT COALESCE(is_un_entity, 0) AS is_un FROM simulation_states WHERE id = ?;', [stateId]);
  // UN: neprijatelji/saveznici i prolaz samo iz vazecih mandata rezolucija (REQ-SW-552).
  const isUn = Number(stateRow?.is_un) === 1;
  if (isUn) {
    const access = await resolveUnMandateAccess(simulationId);
    enemyStates = new Set(access.enemyIds);
    relations = {
      ...movement.relations,
      enemies: { ...movement.relations.enemies, [String(stateId)]: access.enemyIds },
      allies: { ...movement.relations.allies, [String(stateId)]: access.allyIds },
      // Clanica UN koja je protivnik u mandatu nije "svoja": inace bi front bio u njenoj unutrasnjosti (REQ-SW-783).
      ownStates: {
        ...movement.relations.ownStates,
        [String(stateId)]: (movement.relations.ownStates[String(stateId)] ?? [stateId]).filter((id) => !enemyStates.has(Number(id)))
      }
    };
  }
  const ownStates = resolveOwnStates(relations, stateId);
  // REQ-SW-693: KF vs separatist — forceTargetFactor na world-u za resolveForceTarget.
  const pressure = await loadSecessionMilitaryPressure(simulationId, stateId);
  const forceTargetFactor = pressure?.forceTargetFactor ?? 1;
  return {
    simulationId, armyId: Number(armyId), stateId, armyName: army.name, monthIndex: await loadMonthIndex(simulationId), grid: context.grid, holderByCell: context.holderByCell,
    relations, ownStates, enemyStates,
    relationOf: enemyStates.size === 0 || isUn ? await loadRelationLookup(simulationId) : null,
    isUn,
    unRiskCities: isUn ? await loadUnRiskCities(simulationId) : [],
    confederationOf: new Map([...movement.membersOf].flatMap(([confederationId, members]) => (
      [...members].map((memberId) => [Number(memberId), Number(confederationId)])
    ))),
    isAllowed: createCellAccess(context.holderByCell, relations, stateId), rules,
    baseCell: resolveArmyBaseCell(army, cityRows, [...ownStates], context.holderByCell),
    cities: cityRows.map((city) => ({
      id: Number(city.id), stateId: Number(city.state_id), name: city.name, cell: Number(city.map_cell),
      population: Number(city.population) || 0, isCapital: Number(city.is_capital) === 1,
      officialStateId: resolveCityOfficialStateId(context.map, { cell: city.map_cell })
    })),
    airBases,
    units,
    armyUnits: units.filter((unit) => unit.armyId === Number(armyId)),
    armyGroups: rows.filter((row) => Number(row.army_id) === Number(armyId)).map((row) => ({
      id: Number(row.id), parentId: row.parent_group_id === null ? null : Number(row.parent_group_id), type: row.group_type,
      isDefault: Number(row.is_default) === 1, isBranch: Boolean(row.branch_kind), branchKind: row.branch_kind ?? null, unitType: row.unit_type, name: row.name
    })),
    battles: await loadArmyBattles(Number(armyId), engagements, rules),
    goals: await listArmyGoals(armyId),
    cellCounts: countCells(context.holderByCell),
    stateArmyCount: await countStateArmies(simulationId, stateId),
    stateNames,
    sectorDeficit: false,
    forceTargetFactor,
    // Snaga koju je premijer odobrio budzetom (REQ-SW-1524).
    defenseTarget: isUn ? null : (await loadBudgetDecision(stateId))?.defense ?? null,
    // Drzaoci nasih gradova: cilj snage u trci (REQ-SW-927).
    reclaimHolderIds: isUn ? [] : (await loadReclaimArmament(simulationId, stateId))?.holderIds ?? [],
    memberUnrest: await loadMemberGarrisonStance(simulationId, stateId),
    guerrilla: await loadGuerrillaWorld(simulationId, stateId, relations, cityRows),
    insurgency: await loadInsurgencyWorld(simulationId, stateId, cityRows)
  };
}

export { loadGeneralWorld, loadGroupStrengths };
