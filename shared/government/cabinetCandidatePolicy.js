// Kandidati za vladu clanice konfederacije (REQ-SW-725): lokalni inzenjeri prvo;
// kada nema slobodnih, uzima se rezervni bazen iz ostalih clanica / savezne drzave,
// uz prednost titularne nacionalnosti.

function isUsableCabinetCandidate(engineer, { diplomatIds, busyIds }) {
  return !diplomatIds.has(engineer.id) && !busyIds.has(engineer.id);
}

function nationalityRank(engineer, titularNationalityId) {
  if (!titularNationalityId) return 0;
  return engineer.nationalityId === titularNationalityId ? 1 : 0;
}

function compareFallbackCandidates(left, right, titularNationalityId) {
  return nationalityRank(right, titularNationalityId) - nationalityRank(left, titularNationalityId)
    || (right.level ?? 0) - (left.level ?? 0)
    || left.id - right.id;
}

// localWorkIds: drzave u kojima clanica / KF inače bira (REQ-SW-512).
// peerWorkIds: ostale clanice i savezna drzava (bez same sebe).
// governmentIds: inzenjeri koji vec sjede u bilo kojoj vladi (ne diramo tuđe kabinete u rezervi).
function resolveCabinetCandidatePool({
  engineers,
  localWorkIds,
  peerWorkIds = new Set(),
  diplomatIds = new Set(),
  busyIds = new Set(),
  governmentIds = new Set(),
  titularNationalityId = null
}) {
  const local = engineers.filter((engineer) => (
    localWorkIds.has(engineer.workStateId) && isUsableCabinetCandidate(engineer, { diplomatIds, busyIds })
  ));
  const peers = engineers
    .filter((engineer) => (
      peerWorkIds.has(engineer.workStateId)
      && !governmentIds.has(engineer.id)
      && isUsableCabinetCandidate(engineer, { diplomatIds, busyIds })
    ))
    .sort((left, right) => compareFallbackCandidates(left, right, titularNationalityId));
  if (local.length) {
    return { candidates: local, fallbackCandidates: peers, source: 'local' };
  }
  return {
    candidates: peers,
    fallbackCandidates: [],
    source: peers.length ? 'confederation' : 'none'
  };
}

export { compareFallbackCandidates, resolveCabinetCandidatePool };
