import { loadConfederationOfMembers } from '../../repositories/confederationMembershipRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';

function resolveConfederationLink(stateId, otherId, confederationOf) {
  const parent = confederationOf.get(stateId);
  if (parent === otherId) return 'parent';
  if (confederationOf.get(otherId) === stateId) return 'member';
  return parent !== undefined && confederationOf.get(otherId) === parent ? 'sibling' : null;
}

function listWarsOf(wars, stateId, names) {
  return wars
    .filter((war) => war.sides.A.includes(stateId) || war.sides.B.includes(stateId))
    .map((war) => {
      const own = war.sides.A.includes(stateId) ? 'A' : 'B';
      const enemyIds = war.sides[own === 'A' ? 'B' : 'A'];
      return {
        warId: war.warId,
        name: war.name,
        startTurn: war.startTurn,
        allyIds: war.sides[own].filter((id) => id !== stateId),
        enemyIds,
        enemyNames: enemyIds.map((id) => names.get(id)).filter(Boolean)
      };
    });
}

// Rat, konfederacija, susjedstvo i osnovni podaci druge drzave za svaki red Odnosa (REQ-SW-680).
async function loadRelationContext(simulationId, stateId, { states, relations, neighborIds }) {
  const [activeWars, confederationOf] = await Promise.all([
    listActiveWarSides(simulationId),
    loadConfederationOfMembers(simulationId)
  ]);
  const byId = new Map(states.map((state) => [state.id, state]));
  const names = new Map(states.map((state) => [state.id, state.name]));
  const parentId = confederationOf.get(stateId) ?? null;
  const wars = listWarsOf(activeWars, stateId, names);
  // Clanica nije ucesnik rata svoje konfederacije, ali mora da ga vidi.
  const confederationWars = parentId === null
    ? []
    : listWarsOf(activeWars, parentId, names).filter((war) => !wars.some((own) => own.warId === war.warId));
  const neighbors = new Set(neighborIds ?? []);
  return {
    wars,
    confederationWars,
    relations: relations.map((entry) => {
      const other = byId.get(entry.stateId);
      return {
        ...entry,
        color: other?.color ?? null,
        reputation: other?.reputation ?? null,
        isNeighbor: neighbors.has(entry.stateId),
        confederationLink: resolveConfederationLink(stateId, entry.stateId, confederationOf),
        warIds: wars.filter((war) => war.enemyIds.includes(entry.stateId)).map((war) => war.warId),
        sharedWarIds: wars.filter((war) => war.allyIds.includes(entry.stateId)).map((war) => war.warId),
        confederationWarIds: confederationWars.filter((war) => war.enemyIds.includes(entry.stateId)).map((war) => war.warId)
      };
    })
  };
}

export { loadRelationContext };
