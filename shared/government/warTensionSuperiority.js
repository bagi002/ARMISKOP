import { statesOfPower, sumPowerPoints } from '../diplomacy/neighborPowers.js';
import { clusterSectors, resolveFrontCells, sumStrengthNear } from '../military/generalGeometry.js';
import { resolveBlocStateIds, sameConfederationBloc } from './warTensionBloc.js';

// Nadmoc prema meti: front + koalicija, ukljucujuci blok konfederacije mete (REQ-SW-418, REQ-SW-1122).

function ratioOf(own, their) {
  return their > 0 ? own / their : (own > 0 ? 2 : 1);
}

// Napad clanice na clanicu iste KF (revansizam, REQ-SW-804) ne uvodi KF u rat (REQ-SW-735), pa blok mete ne brani.
function defendingBlocOf(world, context, targetId) {
  if (sameConfederationBloc(context.confederationOf, world.stateId, targetId)) return [Number(targetId)];
  return resolveBlocStateIds(context.confederationOf, context.membersOf, targetId);
}

function targetDiplomaticAlliesOf(world, targetId) {
  return world.treaties.filter((treaty) => treaty.kind === 'alliance' && [treaty.stateAId, treaty.stateBId].includes(targetId))
    .map((treaty) => (treaty.stateAId === targetId ? treaty.stateBId : treaty.stateAId))
    .filter((id) => id !== world.stateId && !world.ownStates.has(id) && !world.allies.has(id));
}

function targetDefendersOf(world, context, targetId) {
  const bloc = defendingBlocOf(world, context, targetId)
    .filter((id) => id !== Number(targetId) && id !== world.stateId && !world.ownStates.has(id) && !world.allies.has(id));
  return [...new Set([...targetDiplomaticAlliesOf(world, targetId), ...bloc])];
}

function coalitionRatio(world, context, targetId, defenders) {
  const ourIds = [world.stateId, ...world.allies, ...world.ownStates];
  const enemyIds = [...(world.enemies ?? [])].map(Number);
  const sum = (ids) => sumPowerPoints(context.armyPoints, ids, context.confederationOf);
  return ratioOf(sum(ourIds), sum([targetId, ...defenders, ...enemyIds]));
}

function strengthNearFront(world, units, stateIds, centers, borderRadiusKm) {
  const ids = new Set(stateIds.map(Number));
  return units.filter((unit) => ids.has(unit.stateId) && centers.some((cell) => sumStrengthNear(world, [unit], cell, borderRadiusKm) > 0))
    .reduce((sum, unit) => sum + unit.strength, 0);
}

function resolveFrontRatio(world, context, targetId, borderRadiusKm) {
  const theirBloc = defendingBlocOf(world, context, targetId);
  const ourIds = [world.stateId, ...world.ownStates];
  const front = world.grid ? resolveFrontCells(world, new Set(ourIds), new Set(statesOfPower(context.confederationOf, targetId))) : [];
  if (!front.length) {
    return ratioOf(context.armyPoints.get(world.stateId) ?? 0, sumPowerPoints(context.armyPoints, theirBloc, context.confederationOf));
  }
  const centers = clusterSectors(world, front).map((sector) => sector.center);
  return ratioOf(
    strengthNearFront(world, context.units, ourIds, centers, borderRadiusKm),
    strengthNearFront(world, context.units, theirBloc, centers, borderRadiusKm)
  );
}

function resolveSuperiority(world, context, targetId, borderRadiusKm = 100) {
  const defenders = targetDefendersOf(world, context, targetId);
  return {
    value: Math.min(resolveFrontRatio(world, context, targetId, borderRadiusKm), coalitionRatio(world, context, targetId, defenders)),
    // Članice konfederacije koja je meta su ona sama, a ne njeni saveznici.
    allies: defenders.filter((id) => context.confederationOf?.get(id) !== Number(targetId)).length
  };
}

export {
  coalitionRatio,
  resolveFrontRatio,
  resolveSuperiority,
  targetDefendersOf,
  targetDiplomaticAlliesOf
};
