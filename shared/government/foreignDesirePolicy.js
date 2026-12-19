// Zelja kase Spoljni poslovi za budzet premijera (REQ-SW-718): bez nje kasa dobija samo obaveze, pa ministar
// spoljnih poslova nikad nema visak za grantove susjedima ni dobrovoljne uplate UN.
const GRANT_CAP_SHARE = 0.06;
const GRANT_PER_TARGET_SHARE = 0.02;
const MAX_GRANT_TARGETS = 3;
// Drzava sa ciljem form_state finansira svoje vlade u egzilu (REQ-SW-950).
const EXILE_SUPPORT_CAP_SHARE = 0.05;
const UN_CONTRIBUTION_CAP_SHARE = 0.03;

// neighbors: [{ stateId, name, relation }] bez nas, saveznika-clanica i neprijatelja.
// exileNames: vlade u egzilu koje finansiramo radi nacionalnog cilja.
// grants/un: { enabled, params } opcije mandata. cap: gornja granica zelje kase za ciklus.
function resolveForeignDesire({ cap = 0, neighbors = [], grants = null, un = null, exileNames = [] } = {}) {
  const reasons = [];
  let desired = 0;
  const limit = Math.max(0, Number(cap) || 0);
  if (exileNames.length) {
    desired += limit * EXILE_SUPPORT_CAP_SHARE;
    reasons.push(`finansiranje vlade u egzilu: ${exileNames.join(', ')}`);
  }
  if (grants?.enabled) {
    const { minRelation = -30, targetRelation = 50 } = grants.params ?? {};
    const targets = neighbors.filter((entry) => entry.relation >= minRelation && entry.relation < targetRelation)
      .sort((left, right) => left.relation - right.relation).slice(0, MAX_GRANT_TARGETS);
    if (targets.length) {
      const grantDesire = Math.min(limit * GRANT_CAP_SHARE, limit * GRANT_PER_TARGET_SHARE * targets.length);
      desired += grantDesire;
      reasons.push(`grantovi za odnos: ${targets.map((entry) => `${entry.name} (${Math.round(entry.relation)})`).join(', ')}`);
    }
  }
  if (un?.enabled && Number(un.params?.contributionPercent) > 0) {
    desired += limit * UN_CONTRIBUTION_CAP_SHARE;
    reasons.push(`dobrovoljna uplata UN (${un.params.contributionPercent}% viska)`);
  }
  if (!reasons.length) reasons.push('nema susjeda za grant ni uplata UN: samo obaveze');
  return { desired: Math.round(Math.min(limit, desired)), reasons, invests: false };
}

export { resolveForeignDesire };
