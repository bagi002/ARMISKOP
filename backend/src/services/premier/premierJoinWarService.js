import { sumPowerPoints } from '../../../../shared/diplomacy/index.js';
import { cachedInPhase } from '../../repositories/cache/phaseCache.js';
import { listOpenDecisionsByKind } from '../../repositories/government/pendingDecisionRepository.js';
import { listActiveWarSides, loadLatestArmyPoints } from '../../repositories/premier/premierWarRepository.js';
import { loadIndependenceWarRules } from '../../repositories/independenceWar/independenceWarRulesRepository.js';

// Dobrovoljni ulazak u tudji rat (REQ-SW-444): drzava koja nije u ratu ulazi na stranu prijatelja sa odnosom bar
// praga, ako na drugoj strani nema prijatelja, saveznika ni drzave sa kojom ima nenapadanje, i ako strana prijatelja
// zajedno sa nama ima bar zadati procenat vojnih poena druge strane.
const OTHER_SIDE = Object.freeze({ A: 'B', B: 'A' });

function hasNonAggression(world, otherId) {
  return world.treaties.some((treaty) => treaty.kind === 'non_aggression'
    && [treaty.stateAId, treaty.stateBId].includes(world.stateId) && [treaty.stateAId, treaty.stateBId].includes(otherId));
}

function sideStrengthPercent(world, war, side, points) {
  const ours = sumPowerPoints(points, [...war.sides[side], world.stateId], world.confederationOf);
  const theirs = sumPowerPoints(points, war.sides[OTHER_SIDE[side]], world.confederationOf);
  return theirs > 0 ? (ours / theirs) * 100 : Infinity;
}

// Vraca kandidata, { weak } kada je strana preslaba ili null.
function sideCandidate(world, war, side, params, points) {
  const friends = war.sides[side].filter((id) => !world.ownStates.has(id) && world.relationOf(world.stateId, id) >= params.joinRelation);
  if (!friends.length) return null;
  const others = war.sides[OTHER_SIDE[side]];
  const blocked = others.some((id) => world.ownStates.has(id) || world.allies.has(id)
    || world.relationOf(world.stateId, id) >= params.joinRelation || hasNonAggression(world, id));
  if (blocked) return null;
  const strength = sideStrengthPercent(world, war, side, points);
  if (strength < params.joinStrengthPercent) {
    return { weak: `${war.name}: strana prijatelja sa nama ima ${Math.round(strength)}% snage protivnika (treba ${params.joinStrengthPercent}%).` };
  }
  const friendId = [...friends].sort((left, right) => world.relationOf(world.stateId, right) - world.relationOf(world.stateId, left))[0];
  return { warId: war.warId, warName: war.name, side, friendId, relation: world.relationOf(world.stateId, friendId), strength };
}

function strengthText(strength) {
  return Number.isFinite(strength) ? `${Math.round(strength)}% snage protivnika` : 'protivnik bez vojske';
}

async function planJoinWar(world, params) {
  if (!params.joinWars) return { action: null, notes: [] };
  if (world.enemies.size) return { action: null, notes: ['Država je već u ratu; ne ulazi u tuđi rat.'] };
  const open = (await listOpenDecisionsByKind(world.simulationId, 'join_war')).find((decision) => decision.stateId === world.stateId);
  if (open) return { action: null, notes: [`Ulazak u rat (${open.summary}) već čeka potvrdu.`] };
  const points = await cachedInPhase(`armyPoints:${world.simulationId}`, () => loadLatestArmyPoints(world.simulationId));
  // Rat za nezavisnost / ustanak nije za trecu drzavu (REQ-SW-905): ona salje pomoc, ne ulazi u rat.
  const rules = await cachedInPhase(`independenceWarRules:${world.simulationId}`, () => loadIndependenceWarRules(world.simulationId));
  const results = (await listActiveWarSides(world.simulationId))
    .filter((war) => !rules.has(war.warId) || rules.get(war.warId).allowed.has(world.stateId))
    .filter((war) => !war.participants.some((entry) => world.ownStates.has(entry.stateId)))
    .flatMap((war) => ['A', 'B'].map((side) => sideCandidate(world, war, side, params, points)).filter(Boolean));
  const weak = results.filter((entry) => entry.weak).map((entry) => entry.weak);
  const candidates = results.filter((entry) => !entry.weak)
    .sort((left, right) => right.relation - left.relation || left.warId - right.warId);
  const pick = candidates[0];
  if (!pick) return { action: null, notes: weak.length ? weak : [`Nijedan prijatelj sa odnosom bar ${params.joinRelation} nije u ratu u koji bismo ušli.`] };
  const friendName = world.stateNames.get(pick.friendId) ?? `Država ${pick.friendId}`;
  return {
    action: {
      type: 'join', ...pick, friendName,
      reason: `Ulazak u rat "${pick.warName}" na strani države ${friendName} (odnos ${Math.round(pick.relation)}, ${strengthText(pick.strength)})`
    },
    notes: weak
  };
}

export { planJoinWar };
