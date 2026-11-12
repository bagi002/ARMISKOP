// Sporazumi, ultimatumi i UN glasanje ministra spoljnih poslova (REQ-SW-435..437): ciste funkcije.
const TREATY_THRESHOLDS = Object.freeze({
  non_aggression: 'nonAggressionRelation',
  trade: 'tradeRelation',
  passage: 'passageRelation',
  alliance: 'allianceRelation'
});

// Redoslijed predloga: od najslabijeg sporazuma ka savezu.
const PROPOSAL_ORDER = Object.freeze(['non_aggression', 'trade', 'passage', 'alliance']);

function treatyThreshold(kind, params) {
  return params[TREATY_THRESHOLDS[kind]] ?? 100;
}

function decideTreatyOffer(kind, relation, params) {
  const needed = treatyThreshold(kind, params) - params.acceptMargin;
  const accept = relation >= needed;
  return { accept, reason: `odnos ${Math.round(relation)} ${accept ? '>=' : '<'} ${needed}` };
}

// candidates: [{ stateId, name, relation, blockedKinds: Set }]; vraca najbolji predlog ili null.
function pickTreatyProposal(candidates, params) {
  let best = null;
  candidates.forEach((candidate) => {
    PROPOSAL_ORDER.forEach((kind) => {
      if (candidate.blockedKinds.has(kind) || candidate.relation < treatyThreshold(kind, params)) return;
      const margin = candidate.relation - treatyThreshold(kind, params);
      if (!best || margin > best.margin) best = { ...candidate, kind, margin };
    });
  });
  return best;
}

// demand: { type, amount?, isCapital?, cellCount? }; budget = ukupan budzet drzave koja odgovara.
function decideUltimatum({ demand, senderPoints, ourPoints, budget }, params) {
  if (senderPoints <= 0) return { accept: false, reason: 'posiljalac nema vojsku' };
  if (senderPoints <= 0) return { accept: false, reason: 'posiljalac nema vojsku' };
  const ratio = ourPoints > 0 ? (senderPoints / ourPoints) * 100 : Infinity;
  const ratioText = Number.isFinite(ratio) ? `ima ${Math.round(ratio)}% nasih poena` : 'ima vojsku, a mi nemamo';
  if (ratio < params.yieldStrengthPercent) return { accept: false, reason: `posiljalac ${ratioText}` };
  if (demand.type === 'city' && demand.isCapital) return { accept: false, reason: 'trazi glavni grad' };
  if (demand.type === 'money' && demand.amount > Math.max(0, budget) * params.maxMoneyPercent / 100) {
    return { accept: false, reason: `trazeni novac je vise od ${params.maxMoneyPercent}% budzeta` };
  }
  return { accept: true, reason: `posiljalac je jaci (${ratioText})` };
}

// neighbors: [{ stateId, name, relation, points, income, sharesBorder }]; ultimatum samo slabijem susjedu sa losim odnosom.
function pickUltimatumTarget(neighbors, ourPoints, params) {
  const eligible = neighbors.filter((entry) => entry.relation < params.ultimatumMaxRelation
    && entry.sharesBorder
    && ourPoints >= Math.max(1, entry.points) * params.ultimatumStrengthPercent / 100);
  eligible.sort((left, right) => left.relation - right.relation || left.points - right.points);
  return eligible[0] ?? null;
}

function decideMembershipVote(relation, params) {
  return relation >= params.membershipVoteRelation
    ? { vote: 'yes', reason: `odnos ${Math.round(relation)}` }
    : { vote: 'no', reason: `odnos ${Math.round(relation)}` };
}

// neighbors: [{ stateId, name, relation, points }]; prednost jacem susjedu.
function pickGrantTarget(neighbors, params) {
  return neighbors
    .filter((entry) => entry.relation >= params.minRelation && entry.relation < params.targetRelation)
    .sort((left, right) => right.points - left.points || left.relation - right.relation)[0] ?? null;
}

export {
  PROPOSAL_ORDER,
  TREATY_THRESHOLDS,
  decideMembershipVote,
  decideTreatyOffer,
  decideUltimatum,
  pickGrantTarget,
  pickTreatyProposal,
  pickUltimatumTarget
};
