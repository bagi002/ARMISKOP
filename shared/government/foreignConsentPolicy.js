// Saglasnost na zahtjeve drugih drzava i konfederacija (REQ-SW-439, REQ-SW-441): ciste funkcije.
import { decideIndependenceResponse } from '../confederation/index.js';

function verdict(accept, reason) {
  return { accept, reason };
}

function decideAllianceCall({ relation, militaryBalance }, params) {
  if (relation < params.joinWarRelation) return verdict(false, `odnos ${Math.round(relation)} < ${params.joinWarRelation}`);
  if (militaryBalance <= 0) return verdict(false, 'vojna kasa je prazna');
  return verdict(true, `odnos ${Math.round(relation)}`);
}

// Zahtjev za kredit od nas: foreignBalance i foreignMandatory su nasa spoljna kasa i njene obaveze po potezu.
function decideCreditRequest({ relation, amount, foreignBalance, foreignMandatory }, params) {
  if (relation < params.creditRelation) return verdict(false, `odnos ${Math.round(relation)} < ${params.creditRelation}`);
  if (amount > Math.max(0, foreignBalance) * params.creditMaxPercent / 100) {
    return verdict(false, `iznos je vise od ${params.creditMaxPercent}% spoljne kase`);
  }
  if (foreignBalance - amount < Math.max(0, foreignMandatory) * params.creditKeepTurns) {
    return verdict(false, `ne ostaju obaveze za ${params.creditKeepTurns} poteza`);
  }
  return verdict(true, `odnos ${Math.round(relation)}, iznos u granicama spoljne kase`);
}

function decideCreditOffer({ interestPercent, needsMoney }, params) {
  if (interestPercent > params.maxCreditInterestPercent) {
    return verdict(false, `kamata ${interestPercent}% > ${params.maxCreditInterestPercent}%`);
  }
  if (!needsMoney) return verdict(false, 'kase pokrivaju obaveze, kredit nije potreban');
  return verdict(true, `kamata ${interestPercent}%, kase ne pokrivaju obaveze`);
}

function decideConfederationJoin({ relation }, params) {
  return relation >= params.confederationRelation
    ? verdict(true, `odnos ${Math.round(relation)}`)
    : verdict(false, `odnos ${Math.round(relation)} < ${params.confederationRelation}`);
}

// membership: { confederationId, name, relation, contributionPercent } ili null; candidates: [{ stateId, name, relation }].
function planConfederation({ membership, candidates, pendingJoin }, params) {
  if (membership) {
    if (membership.relation < params.leaveRelation) {
      return {
        action: 'declare_independence',
        reason: `${membership.name}: odnos ${Math.round(membership.relation)} < ${params.leaveRelation}, proglasenje nezavisnosti`
      };
    }
    if (Math.round(membership.contributionPercent) !== Math.round(params.contributionPercent)) {
      return { action: 'contribution', reason: `${membership.name}: doprinos ${membership.contributionPercent}% -> ${params.contributionPercent}%` };
    }
    return { action: null, reason: `Clanica konfederacije ${membership.name}, doprinos ${membership.contributionPercent}%.` };
  }
  if (!params.joinConfederation) return { action: null, reason: 'Pristup konfederaciji nije ukljucen.' };
  if (pendingJoin) return { action: null, reason: 'Zahtjev za pristup vec ceka odgovor.' };
  const best = candidates.filter((entry) => entry.relation >= params.joinRelation).sort((left, right) => right.relation - left.relation)[0];
  if (!best) return { action: null, reason: `Nijedna konfederacija nema odnos bar ${params.joinRelation}.` };
  return { action: 'join', target: best, reason: `${best.name}: zahtjev za pristup (odnos ${Math.round(best.relation)}, doprinos ${params.contributionPercent}%)` };
}

export {
  decideAllianceCall,
  decideConfederationJoin,
  decideCreditOffer,
  decideCreditRequest,
  decideIndependenceResponse,
  planConfederation
};
