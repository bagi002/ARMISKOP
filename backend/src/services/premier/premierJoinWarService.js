import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { listActiveWarSides } from '../../repositories/premier/premierWarRepository.js';

// Dobrovoljni ulazak u tudji rat (REQ-SW-444): drzava koja nije u ratu ulazi na stranu prijatelja sa odnosom bar
// praga, ako na drugoj strani nema prijatelja, saveznika ni drzave sa kojom ima nenapadanje.
const OTHER_SIDE = Object.freeze({ A: 'B', B: 'A' });

function hasNonAggression(world, otherId) {
  return world.treaties.some((treaty) => treaty.kind === 'non_aggression'
    && [treaty.stateAId, treaty.stateBId].includes(world.stateId) && [treaty.stateAId, treaty.stateBId].includes(otherId));
}

function sideCandidate(world, war, side, params) {
  const friends = war.sides[side].filter((id) => !world.ownStates.has(id) && world.relationOf(world.stateId, id) >= params.joinRelation);
  if (!friends.length) return null;
  const others = war.sides[OTHER_SIDE[side]];
  const blocked = others.some((id) => world.ownStates.has(id) || world.allies.has(id)
    || world.relationOf(world.stateId, id) >= params.joinRelation || hasNonAggression(world, id));
  if (blocked) return null;
  const friendId = [...friends].sort((left, right) => world.relationOf(world.stateId, right) - world.relationOf(world.stateId, left))[0];
  return { warId: war.warId, warName: war.name, side, friendId, relation: world.relationOf(world.stateId, friendId) };
}

async function planJoinWar(world, params) {
  if (!params.joinWars) return { action: null, notes: [] };
  if (world.enemies.size) return { action: null, notes: ['Drzava je vec u ratu; ne ulazi u tudji rat.'] };
  const open = (await listOpenDecisionsByKind(world.simulationId, 'join_war')).find((decision) => decision.stateId === world.stateId);
  if (open) return { action: null, notes: [`Ulazak u rat (${open.summary}) vec ceka potvrdu.`] };
  const candidates = (await listActiveWarSides(world.simulationId))
    .filter((war) => !war.participants.some((entry) => world.ownStates.has(entry.stateId)))
    .flatMap((war) => ['A', 'B'].map((side) => sideCandidate(world, war, side, params)).filter(Boolean))
    .sort((left, right) => right.relation - left.relation || left.warId - right.warId);
  const pick = candidates[0];
  if (!pick) return { action: null, notes: [`Nijedan prijatelj sa odnosom bar ${params.joinRelation} nije u ratu u koji bismo usli.`] };
  const friendName = world.stateNames.get(pick.friendId) ?? `Drzava ${pick.friendId}`;
  return {
    action: {
      type: 'join', ...pick, friendName,
      reason: `Ulazak u rat "${pick.warName}" na strani drzave ${friendName} (odnos ${Math.round(pick.relation)})`
    },
    notes: []
  };
}

export { planJoinWar };
