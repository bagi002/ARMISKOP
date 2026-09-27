import { AIRCRAFT, HELICOPTERS, PVO, airDetectionCategories, canonicalizeCombatNumber,
  countCategoryQuantity, summarizeCategoryTotals, groundFundTargetCategories } from './combatCategories.js';
import { resolveAircraftAirShare, resolveOpponentDefenseMultiplier, resolvePenetratingDamage } from './combatBalancePolicy.js';

function sum(totals, categories, field) {
  return [...categories].reduce((total, category) => total + totals[category][field], 0);
}

function resolveSideCombatPoints(sideStacks, opponentStacks, { opponentRole = null, frontPosition = 0 } = {}) {
  const categoryTotals = summarizeCategoryTotals(sideStacks);
  const opponent = summarizeCategoryTotals(opponentStacks);
  const hasAir = countCategoryQuantity(opponentStacks, airDetectionCategories) > 0;
  const aircraftAttack = categoryTotals[AIRCRAFT].attack;
  const aircraftAirShare = hasAir ? resolveAircraftAirShare(opponent) : 0;
  const aircraftAirAttack = aircraftAttack * aircraftAirShare;
  const aircraftGroundAttack = aircraftAttack - aircraftAirAttack;
  const pvoAttackContribution = hasAir ? categoryTotals[PVO].attack : 0;
  const airAttack = aircraftAirAttack + pvoAttackContribution;
  const groundAttack = sum(categoryTotals, groundFundTargetCategories, 'attack')
    - categoryTotals[PVO].attack + aircraftGroundAttack;
  const airDefense = sum(opponent, [AIRCRAFT, HELICOPTERS, PVO], 'defense');
  const groundDefense = sum(opponent, groundFundTargetCategories, 'defense')
    * resolveOpponentDefenseMultiplier(opponentRole, frontPosition);
  return {
    categoryTotals,
    airPoints: resolvePenetratingDamage(airAttack, airDefense),
    groundPoints: resolvePenetratingDamage(groundAttack, groundDefense),
    pvoAttackCounted: hasAir,
    pvoAttackContribution: canonicalizeCombatNumber(pvoAttackContribution),
    aircraftAirShare,
    aircraftAirAttack: canonicalizeCombatNumber(aircraftAirAttack),
    aircraftGroundAttack: canonicalizeCombatNumber(aircraftGroundAttack)
  };
}

function resolveRoundCombatPoints(attackerStacks, defenderStacks, { frontPosition = 0 } = {}) {
  return {
    attacker: resolveSideCombatPoints(attackerStacks, defenderStacks, { opponentRole: 'defender', frontPosition }),
    defender: resolveSideCombatPoints(defenderStacks, attackerStacks, { opponentRole: 'attacker', frontPosition })
  };
}
export { resolveRoundCombatPoints, resolveSideCombatPoints };
