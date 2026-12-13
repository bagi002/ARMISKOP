import { allocateLargestRemainder } from './largestRemainder.js';
import { STATE_BUDGET, resolveExpenseBudget } from './stateBudgetPolicy.js';

// Budzeti vojski unutar kase Vojska (REQ-SW-381..384); nerasporedjeni dio = kasa Vojska - zbir budzeta vojski.
function roundCents(value) {
  return Math.round((Number(value) || 0) * 100) / 100;
}

function isMilitaryExpense(expenseCategory) {
  return resolveExpenseBudget(expenseCategory) === STATE_BUDGET.MILITARY;
}

// shares = [{ armyId, percent }]; vraca Map armyId -> iznos (centi); ostatak ostaje nerasporedjen.
function splitMilitaryIncome(amount, shares) {
  const value = Number(amount) || 0;
  const parts = new Map();
  if (value <= 0) return parts;
  shares.forEach(({ armyId, percent }) => {
    const part = Math.floor(value * (Number(percent) || 0)) / 100;
    if (part > 0) parts.set(Number(armyId), roundCents(part));
  });
  return parts;
}

// Dio zajednickog rashoda (doprinos konfederaciji) koji placa kasa Vojska skida se vojskama po istim procentima
// kao priliv; zaokruzuje se navise da nerasporedjeni dio ne ode u minus zbog centi (REQ-SW-739).
function splitMilitaryCharge(amount, shares) {
  const value = Number(amount) || 0;
  const parts = new Map();
  if (value <= 0) return parts;
  const totalCents = Math.round(value * 100);
  const percentSum = shares.reduce((sum, entry) => sum + (Number(entry.percent) || 0), 0);
  // Zbir za vojske je jedan cijeli broj centi (najveci ostatak), pa ne zavisi od zaokruzivanja po vojsci.
  const armyCents = Math.min(totalCents, Math.ceil(Math.round(totalCents * percentSum * 1e6) / 1e8));
  const cents = allocateLargestRemainder(armyCents, shares.map((entry) => Number(entry.percent) || 0));
  shares.forEach(({ armyId }, index) => {
    if (cents[index] > 0) parts.set(Number(armyId), cents[index] / 100);
  });
  return parts;
}

function sumArmyShares(shares) {
  return shares.reduce((sum, entry) => sum + (Number(entry.percent) || 0), 0);
}

// input = { armyId: percent }; svaka vojska drzave mora imati cijeli procenat 0-100, a zbir najvise 100.
function validateArmyShares(input, armies) {
  const shares = [];
  for (const army of armies) {
    const raw = input?.[army.id] ?? input?.[String(army.id)] ?? 0;
    const percent = Number(raw);
    if (!Number.isInteger(percent) || percent < 0 || percent > 100) {
      return { error: `Procenat za vojsku "${army.name}" mora biti cijeli broj od 0 do 100.` };
    }
    shares.push({ armyId: Number(army.id), percent });
  }
  const total = sumArmyShares(shares);
  if (total > 100) return { error: `Zbir procenata vojski je ${total}%; najvise je 100%.` };
  return { shares, unassignedPercent: 100 - total };
}

// Pocetni procenti postojecih vojski: jednaki dijelovi od 100 (prelaz postojecih simulacija).
function equalArmyShares(armyIds) {
  const parts = allocateLargestRemainder(100, armyIds.map(() => 1));
  return armyIds.map((armyId, index) => ({ armyId: Number(armyId), percent: parts[index] ?? 0 }));
}

function resolveUnassignedBalance(militaryBalance, armyBalances) {
  const assigned = armyBalances.reduce((sum, value) => sum + (Number(value) || 0), 0);
  return roundCents((Number(militaryBalance) || 0) - assigned);
}

// Koliko poteza stanje pokriva obaveze; null kada obaveza nema.
function resolveCoverageTurns(balance, perTurn) {
  const cost = Number(perTurn) || 0;
  if (cost <= 0) return null;
  return Math.max(0, Math.floor((Number(balance) || 0) / cost));
}

// Raspolozivo za kupovinu: stanje minus obaveze sledeceg obracuna (REQ-SW-384).
function resolveSpendableBalance(balance, obligations) {
  return Math.max(0, roundCents((Number(balance) || 0) - (Number(obligations) || 0)));
}

export {
  equalArmyShares,
  isMilitaryExpense,
  resolveCoverageTurns,
  resolveSpendableBalance,
  resolveUnassignedBalance,
  roundCents,
  splitMilitaryCharge,
  splitMilitaryIncome,
  sumArmyShares,
  validateArmyShares
};
