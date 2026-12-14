import { planFormationConsolidation, planMemberFormations } from '../../../../shared/military/index.js';
import { resolveScheduledStateName, scheduleOwnedArmyNames } from '../../../../shared/game/mapScenarioNameSchedule.js';
import { all } from '../../config/database.js';
import { findBudgetArmy } from '../../repositories/armyBudget/armyBudgetPotRepository.js';
import { countOpenProcurement } from '../../repositories/defense/defenseArmyBalanceRepository.js';
import { loadGeneralArmy } from '../../repositories/general/generalArmyRepository.js';
import { listStateNameScheduleRows } from '../../repositories/stateNames/stateNameScheduleRepository.js';
import { findMapTemplateByName } from '../maps/mapCatalogService.js';

// Formacije clanice KF iz scenarija (REQ-SW-751) i njihovo spajanje u glavnu vojsku poslije izlaska (REQ-SW-752).

async function loadScheduleContext(simulationId, stateId) {
  const row = (await listStateNameScheduleRows(simulationId)).find((entry) => entry.stateId === Number(stateId));
  if (!row) return null;
  const [simulation] = await all('SELECT map_name, current_year FROM simulations WHERE id = ?;', [simulationId]);
  const formations = findMapTemplateByName(simulation?.map_name)?.scenario?.memberFormations?.[row.baseName] ?? [];
  return { row, formations, year: Number(simulation?.current_year) };
}

// Nova dodatna formacija clanice (MUP, ZNG...) kada je KF limit vojnika dovoljno velik.
async function planMemberFormationCreate(world, rules, takenNames) {
  const context = await loadScheduleContext(world.simulationId, world.stateId);
  if (!context?.formations.length) return [];
  return planMemberFormations({
    formations: context.formations, rules, stateArmyNames: world.armies.map((army) => army.name), takenNames
  });
}

async function loadFormationArmy(simulationId, army) {
  const loaded = await loadGeneralArmy(simulationId, army.armyId);
  const nameById = new Map(loaded.groups.map((group) => [group.id, group.name]));
  return {
    armyId: army.armyId, name: army.name,
    units: loaded.groups.filter((group) => group.type === 'unit' && !group.isDefault)
      .map((group) => ({ ...group, parentName: group.parentId === null ? null : nameById.get(group.parentId) ?? null })),
    reserveStacks: loaded.stacks.filter((stack) => stack.groupId === loaded.reserveGroupId && !stack.inTransit && stack.quantity > 0),
    weaponCount: loaded.stacks.reduce((sum, stack) => sum + stack.quantity, 0),
    openProcurement: await countOpenProcurement(army.armyId),
    balance: (await findBudgetArmy(army.armyId))?.balance ?? 0
  };
}

async function loadMainArmy(simulationId, army) {
  const loaded = await loadGeneralArmy(simulationId, army.armyId);
  const holdings = new Map(loaded.groups.filter((group) => group.type === 'holding' && group.parentId === null && group.zone === 'active')
    .map((group) => [group.name, group.id]));
  return { armyId: army.armyId, name: army.name, holdings, reserveGroupId: loaded.reserveGroupId };
}

// Poslije izlaska iz KF: formacije iz scenarija (TO, MUP, ZNG...) postepeno prelaze u glavnu vojsku (armyName izlaska).
async function planMemberFormationConsolidation(world) {
  const context = await loadScheduleContext(world.simulationId, world.stateId);
  if (!context) return [];
  const { row, formations, year } = context;
  const left = row.startConfederationId !== null && row.confederationId === null;
  if (!left || !world.armies.length) return [];
  const facts = { year, leftConfederation: true, federationMembers: row.memberCount };
  const mainName = resolveScheduledStateName({ baseName: row.baseName, schedule: row.schedule, facts }).armyName;
  if (!mainName) return [];
  const legacyNames = new Set([...scheduleOwnedArmyNames(row), ...formations.map((formation) => formation.name)]);
  legacyNames.delete(mainName);
  const mainArmy = world.armies.find((army) => army.name === mainName);
  const legacy = world.armies.filter((army) => legacyNames.has(army.name));
  if (!mainArmy) {
    // Nema vojske koju je raspored preimenovao (npr. TO je ugasena): najstarija formacija postaje glavna vojska.
    const taken = await all('SELECT id FROM simulation_armies WHERE simulation_id = ? AND LOWER(name) = LOWER(?);', [world.simulationId, mainName]);
    if (!legacy.length || taken.length) return [];
    return [{ kind: 'rename', armyId: legacy[0].armyId, name: mainName, reason: `${legacy[0].name} postaje ${mainName}` }];
  }
  if (!legacy.length) return [];
  const loaded = [];
  for (const army of legacy) loaded.push(await loadFormationArmy(world.simulationId, army));
  return planFormationConsolidation({ formations: loaded, main: await loadMainArmy(world.simulationId, mainArmy) });
}

export { loadFormationArmy, loadMainArmy, planMemberFormationConsolidation, planMemberFormationCreate };
