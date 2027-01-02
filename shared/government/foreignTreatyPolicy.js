// Sporazumi, ultimatumi i UN glasanje ministra spoljnih poslova (REQ-SW-435..437, REQ-SW-565): ciste funkcije.
const TREATY_THRESHOLDS = Object.freeze({
  non_aggression: 'nonAggressionRelation',
  trade: 'tradeRelation',
  passage: 'passageRelation',
  alliance: 'allianceRelation'
});

// Redoslijed predloga: od najslabijeg sporazuma ka savezu.
const PROPOSAL_ORDER = Object.freeze(['non_aggression', 'trade', 'passage', 'alliance']);

// Vojno potreban prolaz ide ispred sporazuma koji samo poboljsavaju odnos (REQ-SW-773).
const PASSAGE_NEED_BONUS = 40;
// Zajednicka opasnost spusta prag za savez (REQ-SW-1530): drzave ujedinjuje isti jaci neprijatelj, ne samo simpatija.
const SHARED_THREAT_DISCOUNT = 60;
const GOAL_STRONG_FAVOR = 3;
const GOAL_RELATION_DISCOUNT = 5;

function treatyThreshold(kind, params, sharedThreat = 0) {
  const threshold = params[TREATY_THRESHOLDS[kind]] ?? 100;
  return kind === 'alliance' ? Math.round(threshold - SHARED_THREAT_DISCOUNT * sharedThreat) : threshold;
}

function decideTreatyOffer(kind, relation, params, context = {}) {
  // Ne prihvataj savez sa neprijateljem naseg saveznika / dok smo u ratu sa njim.
  if (kind === 'alliance' && (context.isEnemy || context.enemyOfAlly)) {
    return { accept: false, reason: context.isEnemy ? 'ratujemo protiv predlagača' : 'predlagač ratuje protiv našeg saveznika' };
  }
  const needed = treatyThreshold(kind, params, context.sharedThreat) - params.acceptMargin;
  const accept = relation >= needed;
  return { accept, reason: `odnos ${Math.round(relation)} ${accept ? '>=' : '<'} ${needed}` };
}

// Score: margin odnosa + bonus za granicu i zajednicke neprijatelje (savez).
// goalBias (REQ-SW-686): blagi score adjust po nacionalnim ciljevima.
function scoreTreatyCandidate(candidate, kind, params, goalBias = null) {
  const margin = candidate.relation - treatyThreshold(kind, params, candidate.sharedThreat);
  let score = margin;
  if (candidate.sharesBorder) score += 8;
  if (kind === 'passage') {
    if (!candidate.passageNeed) return null;
    score += PASSAGE_NEED_BONUS;
  }
  if (kind === 'alliance') score += Math.min(20, (candidate.sharedEnemyCount ?? 0) * 10);
  if (kind === 'alliance' && (candidate.isEnemy || candidate.enemyOfAlly)) return null;
  if (goalBias?.treatyScoreAdjust) score += goalBias.treatyScoreAdjust(candidate.stateId, kind);
  return score;
}

// candidates: [{ stateId, name, relation, blockedKinds, sharesBorder?, sharedEnemyCount?, sharedThreat?, isEnemy?, enemyOfAlly?, passageNeed? }].
// Prolaz se predlaze samo uz passageNeed (REQ-SW-773).
function pickTreatyProposal(candidates, params, goalBias = null) {
  let best = null;
  candidates.forEach((candidate) => {
    PROPOSAL_ORDER.forEach((kind) => {
      if (candidate.blockedKinds.has(kind) || candidate.relation < treatyThreshold(kind, params, candidate.sharedThreat)) return;
      const score = scoreTreatyCandidate(candidate, kind, params, goalBias);
      if (score === null) return;
      if (!best || score > best.score) best = { ...candidate, kind, margin: score, score };
    });
  });
  return best;
}

// Nacionalni cilj alliance_with (REQ-SW-729): savez sa ciljnom drzavom ide ispred ostalih predloga, a uz jak favor
// prag odnosa je 5 nizi (kao kod ujedinjenja). targetIds su vec poredani po prioritetu cilja.
function pickGoalAlliance(candidates, params, goalBias, targetIds = []) {
  for (const targetId of targetIds) {
    const candidate = candidates.find((entry) => entry.stateId === targetId);
    if (!candidate || candidate.blockedKinds.has('alliance') || candidate.isEnemy || candidate.enemyOfAlly) continue;
    const favor = goalBias?.relationScoreBonus?.(targetId) ?? 0;
    const needed = treatyThreshold('alliance', params, candidate.sharedThreat) - (favor >= GOAL_STRONG_FAVOR ? GOAL_RELATION_DISCOUNT : 0);
    if (candidate.relation >= needed) return { ...candidate, kind: 'alliance', needed };
  }
  return null;
}

// demand: { type, amount?, isCapital?, cellCount? }; budget = ukupan budzet drzave koja odgovara.
function decideUltimatum({ demand, senderPoints, ourPoints, budget }, params) {
  if (senderPoints <= 0) return { accept: false, reason: 'pošiljalac nema vojsku' };
  const ratio = ourPoints > 0 ? (senderPoints / ourPoints) * 100 : Infinity;
  const ratioText = Number.isFinite(ratio) ? `ima ${Math.round(ratio)}% naših poena` : 'ima vojsku, a mi nemamo';
  if (ratio < params.yieldStrengthPercent) return { accept: false, reason: `pošiljalac ${ratioText}` };
  if (demand.type === 'city' && demand.isCapital) return { accept: false, reason: 'traži glavni grad' };
  if (demand.type === 'money' && demand.amount > Math.max(0, budget) * params.maxMoneyPercent / 100) {
    return { accept: false, reason: `traženi novac je više od ${params.maxMoneyPercent}% budžeta` };
  }
  return { accept: true, reason: `pošiljalac je jači (${ratioText})` };
}

// neighbors: [{ stateId, name, relation, points, income, sharesBorder }]; ultimatum samo slabijem susjedu sa losim odnosom.
function pickUltimatumTarget(neighbors, ourPoints, params, goalBias = null) {
  const eligible = neighbors.filter((entry) => entry.relation < params.ultimatumMaxRelation
    && entry.sharesBorder
    && ourPoints >= Math.max(1, entry.points) * params.ultimatumStrengthPercent / 100
    && !(goalBias?.avoidAggressionIds?.has(Number(entry.stateId))));
  eligible.sort((left, right) => {
    const leftAdj = goalBias?.ultimatumScoreAdjust?.(left.stateId) ?? 0;
    const rightAdj = goalBias?.ultimatumScoreAdjust?.(right.stateId) ?? 0;
    return (left.relation + leftAdj) - (right.relation + rightAdj) || left.points - right.points;
  });
  return eligible[0] ?? null;
}

// context: { isEnemy?, isAlly?, enemyOfAlly?, atWarWithApplicant? }.
function decideMembershipVote(relation, params, context = {}) {
  if (context.isEnemy || context.atWarWithApplicant) {
    return { vote: 'no', reason: 'aplikant ratuje protiv nas' };
  }
  if (context.enemyOfAlly) {
    return { vote: 'no', reason: 'aplikant ratuje protiv našeg saveznika' };
  }
  if (context.isAlly) {
    return { vote: 'yes', reason: 'saveznik' };
  }
  return relation >= params.membershipVoteRelation
    ? { vote: 'yes', reason: `odnos ${Math.round(relation)}` }
    : { vote: 'no', reason: `odnos ${Math.round(relation)}` };
}

// neighbors: [{ stateId, name, relation, points }]; prednost jacem susjedu.
// goalBias: medju kandidatima prvo blaga prednost ka ciljnim drzavama, pa snaga (REQ-SW-686).
function pickGrantTarget(neighbors, params, goalBias = null) {
  return neighbors
    .filter((entry) => entry.relation >= params.minRelation && entry.relation < params.targetRelation)
    .sort((left, right) => {
      const leftBonus = goalBias?.grantScoreAdjust?.(left.stateId) ?? 0;
      const rightBonus = goalBias?.grantScoreAdjust?.(right.stateId) ?? 0;
      return rightBonus - leftBonus
        || right.points - left.points
        || left.relation - right.relation;
    })[0] ?? null;
}

export {
  PROPOSAL_ORDER,
  TREATY_THRESHOLDS,
  decideMembershipVote,
  decideTreatyOffer,
  decideUltimatum,
  pickGoalAlliance,
  pickGrantTarget,
  pickTreatyProposal,
  pickUltimatumTarget
};
