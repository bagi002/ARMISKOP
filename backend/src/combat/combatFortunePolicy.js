import { createRandom } from '../../../shared/map/prng.js';
import { canonicalizeCombatNumber } from './combatCategories.js';

// Najveci otklon srece od nominalnog fonda; trouglasta raspodela cini krajnosti retkim.
const FORTUNE_SPREAD = 0.15;
const NEUTRAL_SIDE_FORTUNE = Object.freeze({ air: 1, ground: 1 });

function resolveFortuneSeed(battle) {
  if (battle?.id === null || battle?.id === undefined) {
    return null;
  }

  const roundNumber = battle.roundNumber ?? Number(battle.roundsPlayed ?? 0) + 1;
  return `battle-${battle.id}-round-${roundNumber}`;
}

function drawFortuneFactor(random) {
  return canonicalizeCombatNumber(1 + FORTUNE_SPREAD * (random() + random() - 1));
}

// Isti seed daje isti predlog i isto izvrsenje kruga; bez ID bitke sreca je neutralna.
function resolveRoundFortune(battle) {
  const seed = resolveFortuneSeed(battle);

  if (!seed) {
    return { seed: null, attacker: { ...NEUTRAL_SIDE_FORTUNE }, defender: { ...NEUTRAL_SIDE_FORTUNE } };
  }

  const random = createRandom(seed);
  const attacker = { air: drawFortuneFactor(random), ground: drawFortuneFactor(random) };
  const defender = { air: drawFortuneFactor(random), ground: drawFortuneFactor(random) };
  return { seed, attacker, defender };
}

function applySideFortune(points, factors) {
  return {
    ...points,
    nominalAirPoints: points.airPoints,
    nominalGroundPoints: points.groundPoints,
    airPoints: canonicalizeCombatNumber(points.airPoints * factors.air),
    groundPoints: canonicalizeCombatNumber(points.groundPoints * factors.ground)
  };
}

export { FORTUNE_SPREAD, applySideFortune, resolveFortuneSeed, resolveRoundFortune };
