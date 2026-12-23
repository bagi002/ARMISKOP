import { resolveRemainingCareerTurns } from '../education/engineerPolicy.js';

// Kandidati za vladu clanice konfederacije (REQ-SW-725): lokalni inzenjeri prvo;
// kada nema slobodnih, uzima se rezervni bazen iz ostalih clanica / savezne drzave,
// uz prednost titularne nacionalnosti.

// Vlada bira ljude koji mogu ostati na funkciji (REQ-SW-777): inzenjer pred penzijom uzima se samo kad nema drugog.
const CABINET_MIN_SERVICE_TURNS = 12;

function remainingServiceTurns(engineer, turnNumber) {
  return engineer.graduatedTurn == null ? Infinity : resolveRemainingCareerTurns(engineer.graduatedTurn, turnNumber);
}

function listLastingCandidates(candidates, turnNumber) {
  return candidates.filter((engineer) => remainingServiceTurns(engineer, turnNumber) >= CABINET_MIN_SERVICE_TURNS);
}

// Pri istoj ocjeni prednost ima kandidat kome je penzija dalja.
function compareRemainingService(left, right, turnNumber) {
  const [a, b] = [remainingServiceTurns(left, turnNumber), remainingServiceTurns(right, turnNumber)];
  return a === b ? 0 : b - a;
}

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

// Konfederacija smije uzeti inzenjera iz vlade svoje clanice (REQ-SW-1390). localWorkIds ima samo svoju drzavu,
// a za konfederaciju i clanice, pa clanica ne moze uzeti ministra ni konfederaciji ni drugoj clanici.
function isMemberGovernment(stateId, governmentStateId, localWorkIds) {
  return Number(governmentStateId) !== Number(stateId) && localWorkIds.has(Number(governmentStateId));
}

export {
  CABINET_MIN_SERVICE_TURNS,
  compareFallbackCandidates,
  compareRemainingService,
  isMemberGovernment,
  listLastingCandidates,
  resolveCabinetCandidatePool
};
