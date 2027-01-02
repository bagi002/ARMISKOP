import { all } from '../config/database.js';
import { attachGroupEngagements } from '../models/armyGroupEngagementModel.js';
import { attachGroupLocations } from '../models/armyLocationModel.js';
import { findSimulationMap } from './simulationMapRepository.js';
import { isStateAtWar } from './movement/armyWarStateRepository.js';
import { loadArmyMobilization } from './movement/mobilizationCityRepository.js';
import { addCategoryPoints, buildArmyGroupTree } from '../models/armyStructureModel.js';
import { armyCategoryCountKeyByValue, createEmptyCategoryCounts } from '../models/armyWeaponStackModel.js';
import { summarizeArmyUpkeep } from '../../../shared/weapons/armyReadinessPolicy.js';
import { resolveArmyZonePointsWeight } from '../../../shared/weapons/weaponPoints.js';
import {
  ensureSimulationExists,
  findArmyRow,
  listArmyGroupRows,
  listArmyWeaponStackRows
} from './simulationArmyStructureShared.js';
import { loadTechnologyEffects } from './science/technologyRepository.js';
import { loadCategoryRestrictionsForState } from './simulationCategoryRestrictionRepository.js';
import { loadUnPurchasePolicyForState } from './simulationUnPurchasePolicyRepository.js';
import { loadArmyBudgetSummary } from '../services/armyBudget/armyBudgetReadService.js';
import { loadMarketPoints } from './marketPointsRepository.js';
import { loadArmyObligation } from './armyBudget/armyBudgetObligationRepository.js';
import { repairArmyUnitNodesWithChildren } from './simulationArmyUnitChildRepairRepository.js';
import { loadModernizationCostFactor } from '../services/developmentCompany/developmentStatePerks.js';

function resolveArmyTotalsFromStacks(stacks) {
  const totals = createEmptyCategoryCounts();
  let totalWeaponCount = 0;
  let points = 0;
  let rawPoints = 0;
  const categoryPoints = {};

  for (const stack of stacks) {
    const quantity = Number(stack.quantity ?? 0);
    const stackPoints = Number(stack.totalPoints ?? 0);
    const weightedPoints = stackPoints * resolveArmyZonePointsWeight(stack.zone);
    totalWeaponCount += quantity;
    rawPoints += stackPoints;
    points += weightedPoints;
    addCategoryPoints(categoryPoints, stack.category, weightedPoints);

    const countKey = armyCategoryCountKeyByValue[stack.category];
    if (countKey) totals[countKey] += quantity;
  }

  return {
    ...totals,
    totalWeaponCount,
    points,
    rawPoints,
    categoryPoints
  };
}

async function listActiveArmyEngagementRows(simulationId, armyId) {
  return all(
    `
      SELECT e.group_id, e.battle_id, b.war_id, b.name AS battle_name
      FROM simulation_battle_engagements e
      INNER JOIN simulation_battles b ON b.id = e.battle_id
      WHERE e.simulation_id = ? AND e.army_id = ? AND e.status = 'active' AND e.group_id IS NOT NULL;
    `,
    [simulationId, armyId]
  );
}

async function findSimulationArmyStructureById(simulationId, armyId) {
  await ensureSimulationExists(simulationId);

  const armyRow = await findArmyRow(simulationId, armyId);

  if (!armyRow) {
    return null;
  }

  await repairArmyUnitNodesWithChildren(simulationId, armyId);

  const [groupRows, stackRows, unPurchasePolicy, engagementRows, budget, turnCosts, marketPoints] = await Promise.all([
    listArmyGroupRows(simulationId, armyId),
    listArmyWeaponStackRows(simulationId, armyId),
    loadUnPurchasePolicyForState(simulationId, armyRow.state_id),
    listActiveArmyEngagementRows(simulationId, armyId),
    loadArmyBudgetSummary(armyId),
    loadArmyObligation(simulationId, armyRow.state_id, armyId),
    loadMarketPoints(simulationId)
  ]);

  const categoryRestrictions = await loadCategoryRestrictionsForState(simulationId, armyRow.state_id, unPurchasePolicy);
  const { armyCostFactor } = (await loadTechnologyEffects(Number(simulationId)))(armyRow.state_id);
  const { groups, stacks } = buildArmyGroupTree(groupRows, stackRows, {
    armyCostFactor, modernizationCostFactor: await loadModernizationCostFactor(Number(simulationId), armyRow.state_id)
  });
  attachGroupEngagements(groups, engagementRows);
  const [map, cityRows] = await Promise.all([
    findSimulationMap(simulationId),
    all('SELECT id, name, state_id, map_cell FROM simulation_cities WHERE simulation_id = ? ORDER BY name;', [simulationId])
  ]);
  attachGroupLocations(groups, groupRows, map, cityRows);
  const mobilizationCities = await loadArmyMobilization(simulationId, armyId, map);
  const baseCity = cityRows.find((city) => Number(city.id) === Number(armyRow.base_city_id)) ?? null;
  const armyTotals = resolveArmyTotalsFromStacks(stacks);
  const defaultGroup = groups.find((group) => group.isDefault) ?? null;

  return {
    id: armyRow.id,
    simulationId: armyRow.simulation_id,
    stateId: armyRow.state_id,
    stateName: armyRow.state_name,
    stateColor: armyRow.state_color ?? null,
    hasMap: Boolean(map),
    // Raspored u miru vodi bataljone u gradove, a u ratu ne (REQ-SW-1433).
    isAtWar: await isStateAtWar(simulationId, armyRow.state_id),
    baseCityId: baseCity ? Number(baseCity.id) : null,
    baseCityName: baseCity?.name ?? null,
    // Gradovi koje drzava zvanicno posjeduje i drzi (REQ-SW-941): izbor baznog grada i grada mobilizacije.
    baseCityOptions: mobilizationCities.map((city) => ({ id: city.id, name: city.name })),
    name: armyRow.name,
    points: armyTotals.points,
    rawPoints: armyTotals.rawPoints,
    categoryPoints: armyTotals.categoryPoints,
    personnel: groups.reduce((sum, group) => sum + (group.type === 'unit' ? group.personnel : 0), 0),
    soldiers: groups.reduce((sum, group) => sum + (group.type === 'unit' ? group.totalSoldiers : 0), 0),
    smallArmsCount: armyTotals.smallArmsCount,
    armoredVehicleCount: armyTotals.armoredVehicleCount,
    artilleryCount: armyTotals.artilleryCount,
    tankCount: armyTotals.tankCount,
    pvoCount: armyTotals.pvoCount,
    helicopterCount: armyTotals.helicopterCount,
    airplaneCount: armyTotals.airplaneCount,
    totalWeaponCount: armyTotals.totalWeaponCount,
    groups,
    weaponStacks: stacks,
    // Prosjek poena ponude po kategoriji: mjera za zastarjelo (REQ-SW-1511).
    marketPoints,
    defaultGroupId: defaultGroup ? defaultGroup.id : null,
    upkeep: summarizeArmyUpkeep(stacks, armyCostFactor),
    // Svi troskovi vojske za sledeci obracun (REQ-SW-486): plate, odrzavanje i dospjele rate ugovora.
    turnCosts,
    budget,
    unPurchasePolicy,
    categoryRestrictions,
    createdAt: armyRow.created_at
  };
}

export { findSimulationArmyStructureById };
