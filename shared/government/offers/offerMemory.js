// Pamćenje vlade (REQ-SW-1527): šta je ministar obećao, a šta je ostvareno. Ko obećava više nego što ispuni, njegova
// ponuda sljedeći put vrijedi manje; ko ispuni više, vrijedi više. Novi ministar počinje sa punim povjerenjem.
const PRIOR_OUTCOMES = 4;

// Ostvareno prema obećanom: 0 bez učinka, 1 tačno obećano, najviše prema 2 kad je ostvareno mnogo više.
function outcomeScore({ promised, achieved }) {
  if (!(promised > 0)) return 1;
  const ratio = Math.max(0, achieved / promised);
  return (2 * ratio) / (1 + ratio);
}

function resolveTrust(outcomes = []) {
  const counted = outcomes.filter((entry) => entry.promised > 0);
  const total = counted.reduce((sum, entry) => sum + outcomeScore(entry), 0);
  return (PRIOR_OUTCOMES + total) / (PRIOR_OUTCOMES + counted.length);
}

// Obećanje iz odobrenog dijela ponude: zbir polja field (gain ili research) kupljenih koraka; djelimično plaćen korak
// se broji srazmjerno.
function promiseOf(offer, amount, field = 'gain') {
  return offer.steps.reduce((sum, step, index) => {
    const paid = Math.min(step.cost, Math.max(0, amount - offer.spend[index]));
    return sum + (paid > 0 ? ((step[field] ?? 0) * paid) / step.cost : 0);
  }, 0);
}

export { outcomeScore, promiseOf, resolveTrust };
