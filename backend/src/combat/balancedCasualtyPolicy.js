import { airDetectionCategories, canonicalizeCombatNumber, groundFundTargetCategories } from './combatCategories.js';
import { resolveTargetPointCost } from './combatBalancePolicy.js';

const targets = { air: airDetectionCategories, ground: groundFundTargetCategories };
const domains = ['air', 'ground'];
function compareTargets(a, b) {
  return a.quality - b.quality || a.health - b.health
    || a.attack - b.attack || a.defense - b.defense || a.category.localeCompare(b.category)
    || String(a.name).localeCompare(String(b.name))
    || a.lostQuantity / a.quantity - b.lostQuantity / b.quantity
    || Number(a.stackId ?? a.workingId) - Number(b.stackId ?? b.workingId);
}
// Izlozenost W = pocetna kolicina * HELTH * (Qmax / Q): udeo HELTH-a strane, slabije naoruzanje teze.
function resolveExposureWeights(stacks) {
  const weights = {};

  for (const domain of domains) {
    const legal = stacks.filter((stack) => targets[domain].has(stack.category));
    const maxQuality = Math.max(0, ...legal.map((stack) => stack.quality));
    weights[domain] = new Map(legal.map((stack) => [stack.workingId,
      stack.quantity * stack.health * (maxQuality / Math.max(stack.quality, Number.EPSILON))]));
  }

  return weights;
}
function exposureRatio(stack, domain, exposure) {
  return (stack.lostHealth + stack.health / 2) / (exposure[domain].get(stack.workingId) || 1);
}
function candidate(stacks, domain, points, budget, exposure) {
  return stacks.filter((stack) => stack.remainingQuantity > 0 && targets[domain].has(stack.category)
    && stack.health <= budget && resolveTargetPointCost(stack, domain) <= points)
    .sort((a, b) => exposureRatio(a, domain, exposure) - exposureRatio(b, domain, exposure) || compareTargets(a, b))[0]
    ?? null;
}
function pressure(stacks, domain, points) {
  // Helicopters consume twice the ground fund per health point. Cap pressure by legal target stock.
  let remaining = points;
  let value = 0;
  for (const stack of [...stacks].filter((item) => targets[domain].has(item.category)).sort(compareTargets)) {
    const cost = resolveTargetPointCost(stack, domain);
    if (cost <= 0) continue;
    const count = Math.min(stack.quantity, remaining / cost);
    value += count * stack.health;
    remaining -= count * cost;
  }
  return value;
}

function spendBalancedFunds(stacks, funds, nominalCap) {
  const remaining = { air: funds.airPoints, ground: funds.groundPoints };
  const weights = Object.fromEntries(domains.map((domain) => [domain, pressure(stacks, domain, remaining[domain])]));
  const exposure = resolveExposureWeights(stacks);
  const spentHealth = { air: 0, ground: 0 };
  const destructionLog = [];
  let budget = nominalCap;
  let capException = false;
  while (true) {
    let choices = domains.map((domain) => ({ domain, stack: candidate(stacks, domain, remaining[domain], budget, exposure) }))
      .filter((item) => item.stack);
    if (!choices.length && !destructionLog.length) {
      choices = domains.map((domain) => ({ domain, stack: candidate(stacks, domain, remaining[domain], Infinity, exposure) }))
        .filter((item) => item.stack);
      capException = choices.length > 0;
    }
    if (!choices.length) break;
    choices.sort((a, b) => {
      const ratioA = (spentHealth[a.domain] + a.stack.health / 2) / (weights[a.domain] || 1);
      const ratioB = (spentHealth[b.domain] + b.stack.health / 2) / (weights[b.domain] || 1);
      return ratioA - ratioB || compareTargets(a.stack, b.stack) || a.domain.localeCompare(b.domain);
    });
    const { domain, stack } = choices[0];
    const pointCost = resolveTargetPointCost(stack, domain);
    remaining[domain] = canonicalizeCombatNumber(remaining[domain] - pointCost);
    budget = Number.isFinite(budget) ? canonicalizeCombatNumber(budget - stack.health) : budget;
    spentHealth[domain] += stack.health;
    stack.lostHealth += stack.health;
    stack.remainingQuantity -= 1;
    stack.lostQuantity += 1;
    destructionLog.push({ order: destructionLog.length + 1, domain, workingId: stack.workingId,
      unitKey: stack.unitKey, groupId: stack.groupId ?? null, groupName: stack.groupName,
      armyId: stack.armyId ?? null, stackId: stack.stackId ?? null, weaponName: stack.name,
      category: stack.category, health: stack.health, pointCost, quality: stack.quality,
      pointsRemainingAfter: remaining[domain] });
    if (capException) break;
  }
  return { destructionLog, remaining, capException,
    effectiveCap: capException ? destructionLog[0].health : nominalCap,
    remainingCap: Math.max(0, budget) };
}
export { spendBalancedFunds };
