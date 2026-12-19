import { STATE_BUDGET } from '../economy/stateBudgetPolicy.js';

// Prenos zaglavljenog novca izmedju kasa ministarstava (REQ-SW-1121): kada ministarstvo ne moze
// da potrosi kasu (industrija pri zategnutom trzistu, ili infrastruktura zbog limita 25%/maxPerCity),
// visak iznad rezerve za cuvanje ide obrazovanju, da novac ne lezi neiskoriscen.
const IDLE_KEEP_TURNS = 2;
// Vojska prima zaglavljeni visak u ratu (REQ-SW-548); obrazovanje i dalje prima u miru.
const IDLE_TRANSFER_KEYS = Object.freeze([
  STATE_BUDGET.INDUSTRY,
  STATE_BUDGET.INFRASTRUCTURE,
  STATE_BUDGET.EDUCATION,
  STATE_BUDGET.MILITARY
]);

function money(value) {
  return Math.max(0, Number(value) || 0);
}

// Rezerva koju davalac zadrzava: obaveze + tipican trosak cuvanja, za IDLE_KEEP_TURNS buducih poteza.
function resolveIdleReserve(mandatoryNext, keepSpent, keepTurns = IDLE_KEEP_TURNS) {
  return (money(mandatoryNext) + money(keepSpent)) * keepTurns;
}

// Iznos koji se smije premjestiti: stanje kase iznad rezerve.
function resolveIdleAmount(balance, mandatoryNext, keepSpent, keepTurns = IDLE_KEEP_TURNS) {
  return Math.max(0, money(balance) - resolveIdleReserve(mandatoryNext, keepSpent, keepTurns));
}

// keepSpentByKey: { [kasa]: potroseno na keep_level ovog poteza }.
// idleKeys: kase koje ne mogu korisno ulagati (npr. industrija pri zategnutom trzistu).
// receiverWeights: { [kasa]: tezina > 0 } za kase koje primaju (default: jednako obrazovanje + infrastruktura).
// extraReserveByKey: { [kasa]: iznos } dodatna rezerva davaoca (npr. ovopotezna potrosnja infrastrukture, REQ-SW-749).
// minAmountByKey: { [kasa]: iznos } ispod ovoga se ne prenosi nista.
// Vraca { actions: [{ from, to, amount, reason }], notes }.
function planIdleInvestTransfers({
  balances = {},
  mandatoryNext = {},
  labels = {},
  keepSpentByKey = {},
  idleKeys = [],
  receiverWeights = null,
  extraReserveByKey = {},
  minAmountByKey = {}
} = {}) {
  const idle = [...new Set(idleKeys)].filter((key) => IDLE_TRANSFER_KEYS.includes(key));
  const weights = receiverWeights && typeof receiverWeights === 'object'
    ? receiverWeights
    : { [STATE_BUDGET.EDUCATION]: 1 };
  const receivers = IDLE_TRANSFER_KEYS.filter((key) => !idle.includes(key) && money(weights[key]) > 0);
  const weightTotal = receivers.reduce((sum, key) => sum + money(weights[key]), 0);
  const actions = [];
  const notes = [];
  if (!idle.length || !receivers.length || weightTotal <= 0) {
    return { actions, notes };
  }

  const working = Object.fromEntries(IDLE_TRANSFER_KEYS.map((key) => [key, money(balances[key])]));
  idle.forEach((from) => {
    const amount = Math.max(0, resolveIdleAmount(working[from], mandatoryNext[from], keepSpentByKey[from])
      - money(extraReserveByKey[from]));
    if (amount < Math.max(1, money(minAmountByKey[from]))) {
      notes.push(`${labels[from] ?? from}: nema zaglavljenog viska iznad rezerve za cuvanje.`);
      return;
    }
    let left = amount;
    receivers.forEach((to, index) => {
      const share = index === receivers.length - 1
        ? left
        : Math.floor(amount * money(weights[to]) / weightTotal);
      if (share < 1) return;
      working[from] -= share;
      working[to] += share;
      left -= share;
      actions.push({
        from,
        to,
        amount: share,
        reason: `${labels[from] ?? from} -> ${labels[to] ?? to}: ${Math.round(share)} EUR (zaglavljeni visak; cuvanje ostaje u rezervi)`
      });
    });
  });
  return { actions, notes };
}

function keepSpentFromPlan(plan) {
  return (plan?.actions ?? [])
    .filter((action) => action.goal === 'keep_level')
    .reduce((sum, action) => sum + money(action.cost), 0);
}

export {
  IDLE_KEEP_TURNS,
  IDLE_TRANSFER_KEYS,
  keepSpentFromPlan,
  planIdleInvestTransfers,
  resolveIdleAmount,
  resolveIdleReserve
};
