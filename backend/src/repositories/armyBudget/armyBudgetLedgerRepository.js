import { isMilitaryExpense, roundCents, splitMilitaryCharge, splitMilitaryIncome } from '../../../../shared/economy/armyBudgetPolicy.js';
import {
  addToArmyPot,
  findArmyTurnIncome,
  findBudgetArmy,
  listArmyShares,
  recordArmyDeduction,
  recordArmyIncome,
  recordArmyLedgerExpense,
  sumStateArmyBalances
} from './armyBudgetPotRepository.js';

// Vojni rashod vojske skida se iz njenog budzeta i knjizi po vojsci (REQ-SW-381, REQ-SW-383).
async function chargeArmyBudget(stateId, armyId, expenseCategory, amount) {
  if (!isMilitaryExpense(expenseCategory)) return;
  const army = await findBudgetArmy(armyId);
  if (!army || army.stateId !== Number(stateId)) return;
  await addToArmyPot(army.armyId, -amount);
  await recordArmyLedgerExpense(army.armyId, expenseCategory, amount);
}

// Doprinos se naplati prije nego sto stignu svi prihodi poteza; neodbijeni dio vojska odbija iz kasnijeg priliva istog
// poteza, najvise do iznosa tog priliva (nikad iz ranije rasporedjenog novca).
async function settleOwedContribution(armyId, inflow) {
  const { owed } = await findArmyTurnIncome(armyId);
  const settle = Math.min(roundCents(owed), roundCents(inflow));
  if (!(settle > 0)) return;
  await addToArmyPot(armyId, -settle);
  await recordArmyDeduction(armyId, settle, -settle);
}

// Dio priliva koji je stigao u kasu Vojska dijeli se vojskama po procentima (REQ-SW-382).
async function creditMilitaryIncomeToArmies(stateId, militaryAmount) {
  if (!(Number(militaryAmount) > 0)) return;
  const parts = splitMilitaryIncome(militaryAmount, await listArmyShares(stateId));
  for (const [armyId, amount] of parts) {
    await addToArmyPot(armyId, amount);
    await recordArmyIncome(armyId, amount);
    await settleOwedContribution(armyId, amount);
  }
}

// Dio zajednickog rashoda koji placa kasa Vojska skida se vojskama po procentima priliva, ali najvise do priliva koji
// im je u ovom potezu stvarno knjizen (bez ranije izdvojenog novca); ostatak se odbija iz kasnijeg priliva istog poteza,
// a neodbijeni centi ostaju u nerasporedjenom dijelu
// (REQ-SW-739). To je odbitak od priliva, ne rashod vojske: ne ide u knjigu vojske.
async function debitSharedExpenseFromArmies(stateId, militaryAmount) {
  if (!(Number(militaryAmount) > 0)) return;
  const parts = splitMilitaryCharge(militaryAmount, await listArmyShares(stateId));
  for (const [armyId, part] of parts) {
    const booked = await findArmyTurnIncome(armyId);
    const amount = Math.max(0, Math.min(part, roundCents(booked.income - booked.deducted)));
    if (amount > 0) await addToArmyPot(armyId, -amount);
    await recordArmyDeduction(armyId, amount, roundCents(part - amount));
  }
}

async function resolveUnassigned(stateId, militaryBalance) {
  return roundCents((Number(militaryBalance) || 0) - (await sumStateArmyBalances(stateId)));
}

// Izvor vojnog rashoda: budzet vojske te drzave ili nerasporedjeni dio (REQ-SW-383).
async function resolveMilitarySource(stateId, militaryBalance, armyId) {
  const army = armyId ? await findBudgetArmy(armyId) : null;
  if (army && army.stateId === Number(stateId)) return { kind: 'army', army, balance: army.balance };
  return { kind: 'unassigned', army: null, balance: await resolveUnassigned(stateId, militaryBalance) };
}

export { chargeArmyBudget, creditMilitaryIncomeToArmies, debitSharedExpenseFromArmies, resolveMilitarySource, resolveUnassigned };
