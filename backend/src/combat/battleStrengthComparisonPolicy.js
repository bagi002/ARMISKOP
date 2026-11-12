import { resolveBattleRound } from './battleRoundResolver.js';
import { COMBAT_RULESET_VERSION } from './combatBalancePolicy.js';
import {
  AIRCRAFT,
  ARMORED_VEHICLES,
  ARTILLERY,
  HELICOPTERS,
  PVO,
  SMALL_ARMS,
  TANKS,
  canonicalizeCombatNumber
} from './combatCategories.js';
import { isRebalancedRuleset, normalizeCarriedDamage, resolveAircraftAirShare, resolveFrontPushPoints } from './combatBalancePolicy.js';
import { MINIMUM_ADVANTAGE, resolveRelativeAdvantage } from './territoryPolicy.js';

const groundCategories = [SMALL_ARMS, ARTILLERY, ARMORED_VEHICLES, TANKS, HELICOPTERS];

function readTotal(categoryTotals, category, field) {
  return Number(categoryTotals?.[category]?.[field] ?? 0) || 0;
}

function sumTotals(categoryTotals, categories, field) {
  return canonicalizeCombatNumber(categories.reduce((total, category) => total + readTotal(categoryTotals, category, field), 0));
}

function hasAirAssets(categoryTotals) {
  return readTotal(categoryTotals, AIRCRAFT, 'quantity') + readTotal(categoryTotals, HELICOPTERS, 'quantity') > 0;
}

// Sirovi ATK/DEF/HELTH po domenu, istim skupovima kategorija kao u REQ-SW-061:
// kopno su artiljerija, oklopna vozila, tenkovi i helikopteri, a vazduh avioni i PVO.
// Istorijski v2-v4 krugovi delili su ATK aviona fiksno 50/50 kada protivnik ima vazdusne ciljeve.
function resolveDisplayedAirShare(opponentCategoryTotals, rulesetVersion) {
  if (!hasAirAssets(opponentCategoryTotals)) return 0;
  return rulesetVersion === COMBAT_RULESET_VERSION ? resolveAircraftAirShare(opponentCategoryTotals) : 0.5;
}

function summarizeDomainStrength(categoryTotals, opponentCategoryTotals, modern = true, rulesetVersion = COMBAT_RULESET_VERSION) {
  const pvoAttack = hasAirAssets(opponentCategoryTotals) ? readTotal(categoryTotals, PVO, 'attack') : 0;

  const aircraftAttack = readTotal(categoryTotals, AIRCRAFT, 'attack');
  const aircraftAirShare = resolveDisplayedAirShare(opponentCategoryTotals, rulesetVersion);
  const aircraftAirAttack = aircraftAttack * aircraftAirShare;
  return {
    ground: {
      attack: canonicalizeCombatNumber(sumTotals(categoryTotals, groundCategories, 'attack')
        + (modern ? aircraftAttack - aircraftAirAttack : 0)),
      defense: sumTotals(categoryTotals, modern ? [...groundCategories, PVO] : groundCategories, 'defense'),
      health: sumTotals(categoryTotals, modern ? [...groundCategories, PVO] : groundCategories, 'health')
    },
    air: {
      hasAirAssets: hasAirAssets(categoryTotals),
      aircraftAirShare: modern ? aircraftAirShare : 1,
      aircraftGroundAttack: canonicalizeCombatNumber(modern ? aircraftAttack - aircraftAirAttack : 0),
      attack: canonicalizeCombatNumber((modern ? aircraftAirAttack : aircraftAttack) + pvoAttack),
      defense: sumTotals(categoryTotals, modern ? [PVO, AIRCRAFT, HELICOPTERS] : [PVO, AIRCRAFT], 'defense'),
      health: sumTotals(categoryTotals, modern ? [PVO, AIRCRAFT, HELICOPTERS] : [PVO, AIRCRAFT], 'health')
    }
  };
}

function resolveLeader(attackerValue, defenderValue) {
  if (attackerValue === 0 && defenderValue === 0) {
    return 'none';
  }

  const advantage = resolveRelativeAdvantage(attackerValue, defenderValue);

  if (Math.abs(advantage) < MINIMUM_ADVANTAGE) {
    return 'even';
  }

  return advantage > 0 ? 'attacker' : 'defender';
}

function buildDomainComparison(domain, strength, points, carry) {
  const attackerFund = points.attacker[`${domain}Points`];
  const defenderFund = points.defender[`${domain}Points`];
  const total = attackerFund + defenderFund;

  return {
    attacker: { ...strength.attacker[domain], fund: attackerFund, carried: carry.attacker[domain] },
    defender: { ...strength.defender[domain], fund: defenderFund, carried: carry.defender[domain] },
    attackerShare: total > 0 ? canonicalizeCombatNumber(attackerFund / total) : 0.5,
    relativeAdvantage: resolveRelativeAdvantage(attackerFund, defenderFund),
    leader: resolveLeader(attackerFund, defenderFund)
  };
}

function buildPushComparison(points, push = null) {
  const attacker = push?.attacker ?? resolveFrontPushPoints(points.attacker.groundPoints, points.attacker.airPoints);
  const defender = push?.defender ?? resolveFrontPushPoints(points.defender.groundPoints, points.defender.airPoints);
  const total = attacker + defender;

  return {
    attacker,
    defender,
    attackerShare: total > 0 ? canonicalizeCombatNumber(attacker / total) : 0.5,
    relativeAdvantage: resolveRelativeAdvantage(attacker, defender),
    leader: resolveLeader(attacker, defender)
  };
}

// Poredjenje snaga napada i odbrane na kopnu, u vazduhu i u prodoru na frontu.
// points: { attacker, defender } sa categoryTotals, airPoints i groundPoints (REQ-SW-061).
function buildStrengthComparison({ source, points, carriedDamage = null, battle = null, stacks = null, roundResult = null }) {
  const historicalVersion = points.balance?.rulesetVersion;
  const modern = source === 'live' || isRebalancedRuleset(historicalVersion);
  const carry = normalizeCarriedDamage(carriedDamage);
  const version = source === 'live' ? COMBAT_RULESET_VERSION : historicalVersion;
  const strength = {
    attacker: summarizeDomainStrength(points.attacker.categoryTotals, points.defender.categoryTotals, modern, version),
    defender: summarizeDomainStrength(points.defender.categoryTotals, points.attacker.categoryTotals, modern, version)
  };
  const computed = roundResult ?? (battle && stacks ? resolveBattleRound({
    battle: { frontPosition: 0, backlineTerritory: battle.targetTerritory, ...battle, carriedDamage },
    attackerStacks: stacks.attacker, defenderStacks: stacks.defender
  }) : null);
  const push = buildPushComparison(points, computed?.balance.push ?? points.balance?.push);
  return {
    source,
    rulesetVersion: source === 'live' ? COMBAT_RULESET_VERSION : (modern ? historicalVersion : 'legacy'),
    ground: buildDomainComparison('ground', strength, points, carry),
    air: buildDomainComparison('air', strength, points, carry),
    push: { ...push, estimatedFrontShift: computed?.frontShift ?? null }
  };
}

export { buildStrengthComparison, summarizeDomainStrength };
