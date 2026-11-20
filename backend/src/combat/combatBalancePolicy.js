import {
  AIRCRAFT, ARMORED_VEHICLES, ARTILLERY, HELICOPTERS, PVO, SMALL_ARMS, TANKS,
  airTargetPriorities, canonicalizeCombatNumber, groundFundTargetCategories
} from './combatCategories.js';

// Istorijske konstante ostaju za citanje ranijih krugova; novi obracun koristi glatku DEF krivu.
const MINIMUM_PENETRATION_RATIO = 0.2; // Samo za istorijske prikaze/testove starog obracuna.
const COMBAT_RULESET_VERSION = 'battle-v6';
// v2-v6 dele domene i DEF krivu; v3 menja tempo, v4 srazmerne gubitke, srecu i indeks poena,
// v5 deli ATK aviona srazmerno vazdusnim ciljevima protivnika umesto fiksnih 50%,
// v6: izlozenost samo qty*HELTH (bez Qmax/Q) da teško naoruzanje strada srazmerno.
const REBALANCED_RULESET_VERSIONS = new Set(['battle-v2', 'battle-v3', 'battle-v4', 'battle-v5', COMBAT_RULESET_VERSION]);
const DEFENSE_CURVE_WEIGHT = 4;
// Kopneno utvrdjenje pripada strani na sopstvenoj teritoriji.
const DEFENDER_FORTIFICATION_MULTIPLIER = 1.15;
// Nominalni limit; eksplicitni izuzetak jednog cilja sprecava neunistivost.
const MAX_ROUND_HEALTH_LOSS_RATIO = 0.35;
// Udeo vazdusnih poena koji podrzava kopneni prodor pri pomeranju fronta.
const AIR_SUPPORT_FRONT_WEIGHT = 0.25;
// Kopnena vatra obara helikopter neefikasno: unistenje kosta GROUND fond ovoliko puta HELTH.
const GROUND_FIRE_HELICOPTER_COST_MULTIPLIER = 2;

function readHealth(categoryTotals, category) {
  return Math.max(0, Number(categoryTotals?.[category]?.health ?? 0) || 0);
}

// Udeo ATK aviona usmeren na vazduh = udeo HELTH-a protivnickih aviona i helikoptera u HELTH-u svih
// njegovih ciljeva; ostatak ide na kopno. Protivnik bez vazdusnih ciljeva -> 0, samo vazdusni -> 1.
function resolveAircraftAirShare(opponentCategoryTotals) {
  const air = readHealth(opponentCategoryTotals, AIRCRAFT) + readHealth(opponentCategoryTotals, HELICOPTERS);
  if (air <= 0) return 0;
  const ground = [SMALL_ARMS, ARMORED_VEHICLES, ARTILLERY, TANKS, PVO]
    .reduce((total, category) => total + readHealth(opponentCategoryTotals, category), 0);
  return canonicalizeCombatNumber(air / (air + ground));
}

// Poeni fonda potrebni za unistenje jednog primerka; gubitak HELTH-a strane ostaje stvarni HELTH.
function resolveTargetPointCost(stack, domain) {
  const health = Number(stack.health) || 0;
  const multiplier = domain === 'ground' && stack.category === HELICOPTERS ? GROUND_FIRE_HELICOPTER_COST_MULTIPLIER : 1;

  return canonicalizeCombatNumber(health * multiplier);
}

function resolvePenetratingDamage(rawAttack, opposingDefense) {
  const attack = Math.max(0, canonicalizeCombatNumber(rawAttack));

  if (attack === 0) {
    return 0;
  }

  const defense = Math.max(0, Number(opposingDefense) || 0);
  return canonicalizeCombatNumber(attack * (attack / (attack + DEFENSE_CURVE_WEIGHT * defense)));
}

function resolveOpponentDefenseMultiplier(opponentRole, frontPosition = 0) {
  const holdsOwnGround = (opponentRole === 'defender' && frontPosition >= 0)
    || (opponentRole === 'attacker' && frontPosition < 0);
  return holdsOwnGround ? DEFENDER_FORTIFICATION_MULTIPLIER : 1;
}

function resolveRoundHealthLossCap(stacks) {
  let totalHealth = 0;
  let weakestHealth = 0;

  for (const stack of stacks) {
    const quantity = Number(stack.quantity) || 0;
    const health = Number(stack.health) || 0;

    if (quantity <= 0) {
      continue;
    }

    totalHealth += quantity * health;
    weakestHealth = weakestHealth === 0 ? health : Math.min(weakestHealth, health);
  }

  return canonicalizeCombatNumber(Math.max(totalHealth * MAX_ROUND_HEALTH_LOSS_RATIO, weakestHealth));
}

const airTargetCategories = new Set(airTargetPriorities.flat());

function normalizeCarry(value) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? canonicalizeCombatNumber(parsed) : 0;
}

function normalizeCarriedDamage(carriedDamage) {
  return {
    attacker: {
      air: normalizeCarry(carriedDamage?.attacker?.air),
      ground: normalizeCarry(carriedDamage?.attacker?.ground)
    },
    defender: {
      air: normalizeCarry(carriedDamage?.defender?.air),
      ground: normalizeCarry(carriedDamage?.defender?.ground)
    }
  };
}

function resolveHeaviestTargetCost(survivingStacks, categories, domain) {
  return survivingStacks.reduce(
    (maximum, stack) =>
      categories.has(stack.category) ? Math.max(maximum, resolveTargetPointCost(stack, domain)) : maximum,
    0
  );
}

// Istekli poeni prelaze u sledeci krug kao delimicno ostecenje, ali najvise do cene unistenja
// najtezeg preostalog cilja, pa tesko naoruzanje nije neunistivo a prenos ne raste bez granice.
function resolveCarriedDamageAfterRound(losses) {
  return {
    air: canonicalizeCombatNumber(
      Math.min(losses.airPointsExpired, resolveHeaviestTargetCost(losses.survivingStacks, airTargetCategories, 'air'))
    ),
    ground: canonicalizeCombatNumber(
      Math.min(
        losses.groundPointsExpired,
        resolveHeaviestTargetCost(losses.survivingStacks, groundFundTargetCategories, 'ground')
      )
    )
  };
}

function resolveFrontPushPoints(groundPoints, airPoints) {
  return canonicalizeCombatNumber(Number(groundPoints) + Number(airPoints) * AIR_SUPPORT_FRONT_WEIGHT);
}

function isRebalancedRuleset(version) {
  return REBALANCED_RULESET_VERSIONS.has(version);
}

export {
  COMBAT_RULESET_VERSION,
  isRebalancedRuleset,
  DEFENSE_CURVE_WEIGHT,
  AIR_SUPPORT_FRONT_WEIGHT,
  DEFENDER_FORTIFICATION_MULTIPLIER,
  GROUND_FIRE_HELICOPTER_COST_MULTIPLIER,
  MAX_ROUND_HEALTH_LOSS_RATIO,
  MINIMUM_PENETRATION_RATIO,
  normalizeCarriedDamage,
  resolveAircraftAirShare,
  resolveCarriedDamageAfterRound,
  resolveFrontPushPoints,
  resolveOpponentDefenseMultiplier,
  resolvePenetratingDamage,
  resolveRoundHealthLossCap,
  resolveTargetPointCost
};
