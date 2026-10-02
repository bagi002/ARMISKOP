import { FINANCING_RULES } from './companyConstants.js';

// Plan novca ugovora (REQ-SW-191): trosak serije potez pre roka, priliv pri potpisu i u rok serije.
// U istom potezu uplata stize pre proizvodnje, kao u obracunu poteza.
function buildContractCashflow(pkg, { currentTurn, unitCost }) {
  const flows = new Map();
  const add = (turn, amount) => flows.set(turn, (flows.get(turn) ?? 0) + amount);
  for (const payment of pkg.payments ?? []) add(Math.max(currentTurn, Number(payment.dueTurn)), Number(payment.amount));
  for (const batch of pkg.batches.filter((entry) => !entry.fromStock)) {
    add(Math.max(currentTurn, Number(batch.dueTurn) - 1), -batch.quantity * Number(unitCost || 0));
  }

  const turns = [...flows.keys()].sort((left, right) => left - right);
  let balance = 0;
  let peakNeed = 0;
  const deficits = [];
  turns.forEach((turn, index) => {
    balance += flows.get(turn);
    const deficit = Math.max(0, -balance);
    peakNeed = Math.max(peakNeed, deficit);
    if (deficit > 0) deficits.push({ deficit, turns: (turns[index + 1] ?? turn + 1) - turn });
  });
  return { peakNeed, deficits };
}

// Manjak se pokriva prvo slobodnim novcem (oportunitetni trosak), zatim kreditom (kamata).
function resolveFinancingCost(deficits, ownFree) {
  const own = Math.max(0, Number(ownFree || 0));
  return deficits.reduce((sum, { deficit, turns }) => {
    const fromOwn = Math.min(deficit, own);
    return sum + turns * (fromOwn * FINANCING_RULES.ownRatePerTurn + (deficit - fromOwn) * FINANCING_RULES.creditRatePerTurn);
  }, 0);
}

function isFinanceable(peakNeed, { ownFree, creditRoom }) {
  return Number(peakNeed || 0) <= Math.max(0, Number(ownFree || 0)) + Math.max(0, Number(creditRoom || 0)) + 0.01;
}

// Stopa po kojoj firma vrednuje avans: sopstveni novac ako pokriva proizvodnju, inace kredit.
function resolveFinancingRate({ ownFree, productionCost }) {
  return Number(ownFree || 0) >= Number(productionCost || 0) ? FINANCING_RULES.ownRatePerTurn : FINANCING_RULES.creditRatePerTurn;
}

// Korekcija cene serije za avans: usteda ili trosak finansiranja u odnosu na standardni avans.
function resolveAdvanceAdjustment({ advanceShare, turnsToDue, financingRate }) {
  const raw = -(Number(advanceShare || 0) - FINANCING_RULES.standardAdvance)
    * Math.max(0, Number(turnsToDue || 0)) * Number(financingRate ?? FINANCING_RULES.creditRatePerTurn);
  const limit = FINANCING_RULES.maxAdvanceAdjustment;
  return Number(Math.min(limit, Math.max(-limit, raw)).toFixed(4));
}

function listAdvanceFloors() {
  const steps = Math.round(1 / FINANCING_RULES.advanceStep);
  return Array.from({ length: steps + 1 }, (_, index) => Number((index * FINANCING_RULES.advanceStep).toFixed(2)));
}

export { buildContractCashflow, isFinanceable, listAdvanceFloors, resolveAdvanceAdjustment, resolveFinancingCost, resolveFinancingRate };
