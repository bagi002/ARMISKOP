import { resolveMilitaryDesire, resolvePeaceThreat } from '../../../../shared/government/index.js';
import { findMemberRules } from '../../repositories/confederation/confederationRulesRepository.js';
import { loadDefenseBudgetInput } from '../defense/defenseBudgetInput.js';
import { eur } from '../defense/defensePlanService.js';
import { loadStateGoalBias } from '../government/nationalGoalBiasService.js';
import { resolvePreparationBudget } from '../../../../shared/confederation/index.js';
import { loadSecessionPreparation } from '../confederation/secessionPreparationService.js';
import { loadSecessionMilitaryPressure } from '../confederation/confederationSecessionMilitaryService.js';

// Zelja kase Vojska za budzet premijera (REQ-SW-547..549, REQ-SW-715): popuna + rast vojski, u ratu jace,
// a u miru prema prijetnji najjaceg neprijateljski raspolozenog susjeda (0.9x .. 1.4x).
function peaceThreat(world) {
  if (!world?.neighborsOf || !world.armyPoints) return null;
  const own = [...(world.ownStates ?? [world.stateId])].reduce((sum, id) => sum + (world.armyPoints.get(Number(id)) ?? 0), 0);
  const neighbors = [...world.neighborsOf(world.stateId)]
    .filter((id) => !world.ownStates?.has(id) && !world.allies?.has(id))
    .map((id) => ({ stateId: id, relation: world.relationOf(world.stateId, id), points: world.armyPoints.get(id) ?? 0 }));
  return resolvePeaceThreat({ ownPoints: own, neighbors });
}

async function militaryDesire(world, cap, balance = 0, mandatoryNext = 0, cycleTurns = 1) {
  if (world) {
    const rules = await findMemberRules(world.simulationId, world.stateId);
    if (rules && rules.armyAllowed === false) {
      return { desired: 0, reasons: ['Konfederacija ne dozvoljava vojsku: bez vojnog budzeta.'], invests: false };
    }
  }
  const input = world ? await loadDefenseBudgetInput(world, 0) : null;
  if (!input?.armies.length) return { desired: 0, reasons: ['Drzava nema vojsku.'], invests: false };
  const fill = input.armies.reduce((sum, army) => sum + army.request.fill, 0);
  const growth = input.armies.reduce((sum, army) => sum + army.request.growth, 0);
  const atWar = Boolean(world?.enemies?.size);
  const surplus = Math.max(0, (Number(balance) || 0) - Math.max(0, Number(mandatoryNext) || 0) * cycleTurns);
  const goalBias = world ? await loadStateGoalBias(world.simulationId, world.stateId) : null;
  const secession = world ? await loadSecessionMilitaryPressure(world.simulationId, world.stateId) : null;
  const threat = atWar ? null : peaceThreat(world);
  // Priprema AI republike za nezavisnost u miru (REQ-SW-896): postepeno jaca zelja i rezerva kase Vojska.
  const preparation = world && !atWar ? await loadSecessionPreparation(world.simulationId, world.stateId) : null;
  const prepBudget = preparation ? resolvePreparationBudget(preparation.level, cap) : null;
  const resolved = resolveMilitaryDesire({
    fill, growth, atWar, cap, surplus,
    goalLeanFactor: goalBias?.militaryDesireFactor?.() ?? 1,
    secessionDesireFactor: secession?.desireFactor ?? 1,
    threatFactor: threat?.factor ?? 1,
    preparationFactor: prepBudget?.factor ?? 1,
    preparationReserve: prepBudget?.reserve ?? 0,
    reclaimFactor: goalBias?.reclaimArmament?.desireFactor ?? 1
  });
  const reasons = [`popuna vojski ${eur(fill)}`, `rast vojski ${eur(growth)}`];
  if (threat) {
    reasons.unshift(threat.hostileCount
      ? `prijetnja susjeda ${threat.ratio}x nase vojske: zelja x${threat.factor}`
      : `mir bez neprijateljskih susjeda: zelja x${threat.factor}`);
  }
  if (resolved.boosted) reasons.push('rat: +35% zelje za vojsku');
  if (resolved.secessionBoosted) {
    reasons.push(secession?.anyCombinedBehind
      ? 'separatizam: jaca zelja dok KF+lojalni zaostaju (cilj B)'
      : 'separatizam: jaca zelja dok federalna vojska zaostaje (cilj A)');
  }
  if (resolved.preparationBoosted) {
    reasons.push(`priprema za nezavisnost (${Math.round(preparation.level * 100)}%): jaca zelja za vojsku i rezerva kase`);
  }
  if (resolved.reclaimBoosted) {
    const { cityIds, desireFactor } = goalBias.reclaimArmament;
    reasons.unshift(`jacanje vojske za oslobodjenje gradova (${cityIds.length}): zelja x${desireFactor}`);
  }
  if (resolved.funded) reasons.push('kasa Vojska vec pokriva zelju viskom: bez priliva preko zelja');
  else if (resolved.invests) reasons.push('rat/separatizam: visak priliva moze ici Vojsci');
  return { desired: resolved.desired, reasons, invests: resolved.invests, armament: goalBias?.reclaimArmament ?? null };
}

export { militaryDesire, peaceThreat };
