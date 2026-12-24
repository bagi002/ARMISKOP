import { planFormationConsolidation, resolveArmyRoster, resolveSurplusArmies } from '../../../../shared/military/index.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { needsRetirement } from '../../repositories/defense/surplusArmyRepository.js';
import { countPlannedArmies } from '../maps/plannedArmyNames.js';
import { loadFormationArmy, loadMainArmy } from './memberFormationService.js';

// Visak vojski drzave (REQ-SW-766). Clanica KF ima formacije po pravilima KF (REQ-SW-751), pa se ovdje ne dira.
async function loadArmyRoster(world) {
  return resolveArmyRoster(await countPlannedArmies(world.simulationId, world.stateName, world.stateId));
}

async function loadSurplusArmies(world) {
  if (world.armies.length < 2 || (await findMemberRules(world.simulationId, world.stateId))) return { main: null, surplus: [] };
  return resolveSurplusArmies(world.armies, world.stateName, await loadArmyRoster(world));
}

// null = nema viska; inace { actions, notes } za defense.armyBalance. Nabavka i novac idu prvom radnjom (retire),
// pa planer spajanja dobija vojsku bez njih.
async function planSurplusArmies(world) {
  const { main, surplus } = await loadSurplusArmies(world);
  if (!surplus.length) return null;
  const mainArmy = await loadMainArmy(world.simulationId, main);
  const actions = [];
  const formations = [];
  for (const army of surplus) {
    if (await needsRetirement(army.armyId)) {
      actions.push({
        kind: 'retire', armyId: army.armyId, mainArmyId: main.armyId, mainReserveGroupId: mainArmy.reserveGroupId,
        reason: `${army.name} je višak: general, novac i nabavka prelaze u ${main.name}`
      });
    }
    formations.push({ ...(await loadFormationArmy(world.simulationId, army)), openProcurement: 0, balance: 0 });
  }
  actions.push(...planFormationConsolidation({ formations, main: mainArmy }));
  return { actions, notes: [`Višak vojski se spaja u ${main.name}.`] };
}

// Ciljevi i budzet idu samo vojskama koje ostaju, dok raspored vojski spaja visak.
async function withoutSurplusArmies(world, options) {
  if (!options['defense.armyBalance'].enabled) return world;
  const { surplus } = await loadSurplusArmies(world);
  return surplus.length ? { ...world, armies: world.armies.filter((army) => !surplus.includes(army)) } : world;
}

export { loadArmyRoster, planSurplusArmies, withoutSurplusArmies };
