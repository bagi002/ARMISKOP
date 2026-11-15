import { allocateLargestRemainder } from '../economy/largestRemainder.js';

// Raspodjela kase Vojska na vojske (REQ-SW-404, REQ-SW-405). Ulaz:
// { income, militaryBalance, unassignedBalance, reserveCost,
//   armies: [{ armyId, name, balance, obligations, request: { mandatory, fill, growth }, atWar, attack }] }.
const MAX_UNASSIGNED_PERCENT = 50;

function roundMoney(value) {
  return Math.round(Math.max(0, Number(value) || 0) * 100) / 100;
}

function armyWeight(army, params) {
  return (army.atWar ? params.warWeight : 1) * (army.attack ? params.attackWeight : 1);
}

// Daje do needs[i] iz budget-a, srazmjerno needs[i] * weights[i]; vraca potroseno.
function waterFill(alloc, needs, weights, budget) {
  let left = budget;
  const open = new Set(needs.map((need, index) => (need > 0 ? index : -1)).filter((index) => index >= 0));
  while (left > 0.005 && open.size) {
    const total = [...open].reduce((sum, index) => sum + needs[index] * weights[index], 0);
    if (total <= 0) break;
    let given = 0;
    for (const index of [...open]) {
      const part = Math.min(needs[index], left * (needs[index] * weights[index]) / total);
      alloc[index] += part;
      needs[index] -= part;
      given += part;
      if (needs[index] <= 0.005) open.delete(index);
    }
    left -= given;
    if (given <= 0.005) break;
  }
  return budget - left;
}

// tiers: [{ needs, weights }] redom; vraca raspodjelu i neraspodijeljeni ostatak.
function allocateTiers(count, tiers, budget) {
  const alloc = new Array(count).fill(0);
  let left = budget;
  for (const tier of tiers) {
    if (left <= 0.005) break;
    left -= waterFill(alloc, [...tier.needs], tier.weights, left);
  }
  return { alloc, left: Math.max(0, left) };
}

function resolveUnassignedPercent(input, params) {
  const income = Math.max(0, Number(input.income) || 0);
  let percent = params.unassignedPercent;
  if (input.reserveCost > 0 && income > 0) percent = Math.max(percent, Math.ceil((input.reserveCost / (income * params.cycleTurns)) * 100));
  return Math.min(MAX_UNASSIGNED_PERCENT, percent);
}

function perTurnTiers(armies, weights, cycle) {
  const ones = armies.map(() => 1);
  const fill = (filter) => armies.map((army) => (filter(army) ? army.request.fill / cycle : 0));
  return [
    { needs: armies.map((army) => army.request.mandatory), weights: ones },
    { needs: fill((army) => army.atWar), weights: ones },
    { needs: fill((army) => !army.atWar), weights: ones },
    { needs: armies.map((army) => army.request.growth / cycle), weights }
  ];
}

// Jednokratni prenos viska nerasporedjenog: manjak za obaveze, popuna (rat pa ostali), rast, pa ostatak po
// tezini vojski (REQ-SW-507) da novac ne lezi u kasi; vojska ga trosi kroz vodstvo generala.
function planTransfers(input, armies, weights, unassignedPercent) {
  const surplus = (Number(input.unassignedBalance) || 0) - (Number(input.reserveCost) || 0)
    - (Math.max(0, Number(input.militaryBalance) || 0) * unassignedPercent) / 100;
  if (surplus <= 1) return [];
  const ones = armies.map(() => 1);
  const spendable = armies.map((army) => Math.max(0, army.balance - army.obligations));
  const fillGap = armies.map((army, index) => Math.max(0, army.request.fill - spendable[index]));
  const tiers = [
    { needs: armies.map((army) => Math.max(0, army.obligations - army.balance)), weights: ones },
    { needs: fillGap.map((gap, index) => (armies[index].atWar ? gap : 0)), weights: ones },
    { needs: fillGap.map((gap, index) => (armies[index].atWar ? 0 : gap)), weights: ones },
    { needs: armies.map((army, index) => Math.max(0, army.request.growth - Math.max(0, spendable[index] - army.request.fill))), weights }
  ];
  const { alloc, left } = allocateTiers(armies.length, tiers, surplus);
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  if (weightSum > 0) weights.forEach((weight, index) => { alloc[index] += (left * weight) / weightSum; });
  return armies.map((army, index) => ({ armyId: army.armyId, name: army.name, amount: roundMoney(alloc[index]) }))
    .filter((transfer) => transfer.amount >= 1);
}

function planArmyBudgets(input, params) {
  const armies = input.armies ?? [];
  if (!armies.length) return { unassignedPercent: 100, shares: [], transfers: [], lines: [] };
  const cycle = Math.max(1, params.cycleTurns);
  const income = Math.max(0, Number(input.income) || 0);
  const unassignedPercent = resolveUnassignedPercent(input, params);
  const assignable = 100 - unassignedPercent;
  const weights = armies.map((army) => armyWeight(army, params));
  const { alloc, left } = allocateTiers(armies.length, perTurnTiers(armies, weights, cycle), (income * assignable) / 100);
  const weightSum = weights.reduce((sum, weight) => sum + weight, 0);
  weights.forEach((weight, index) => { alloc[index] += (left * weight) / weightSum; });
  const shareWeights = income > 0 ? alloc : armies.map((army, index) => (army.request.mandatory + army.request.fill + army.request.growth) * weights[index] || weights[index]);
  const percents = allocateLargestRemainder(assignable, shareWeights);
  const shares = armies.map((army, index) => ({ armyId: army.armyId, percent: percents[index] ?? 0 }));
  const transfers = params.transferSurplus ? planTransfers(input, armies, weights, unassignedPercent) : [];
  const lines = armies.map((army, index) => ({
    armyId: army.armyId, name: army.name, weight: weights[index], percent: percents[index] ?? 0,
    perTurn: roundMoney((income * (percents[index] ?? 0)) / 100), request: army.request
  }));
  return { unassignedPercent, shares, transfers, lines };
}

export { armyWeight, planArmyBudgets };
