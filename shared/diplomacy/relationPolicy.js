// Odnosi izmedju drzava (REQ-SW-361, REQ-SW-362): -100..+100, bez zapisa 0, blijedjenje 5% po potezu.
const RELATION_MIN = -100;
const RELATION_MAX = 100;
const NEIGHBOR_START_RELATION = -10;
const RELATION_DECAY_SHARE = 0.05;
const RELATION_ZERO_EPSILON = 0.5;

const RELATION_DELTAS = Object.freeze({
  creditRepaid: 5,
  creditDefault: -20,
  unSameVote: 2,
  unSanction: -15,
  warDeclared: -60,
  peaceSigned: 20,
  ultimatumRejected: -25,
  ultimatumAccepted: -10,
  occupiedCityPerTurn: -2,
  allianceRefused: -40,
  pactBreakWithEveryone: -5,
  // Odbijen zahtjev republike za prava/budzet (REQ-SW-614 / REQ-SW-667): blaza kazna da
  // 2–3 odbijanja ne gurnu clanicu ispod leaveRelation (-20) i ne raspade KF.
  rightsDemandRejected: -6,
  // Prihvacen (i djelimican) ustupak malo popravlja odnos, da odnos moze da se oporavi (REQ-SW-745).
  rightsDemandAccepted: 3
});

const GRANT_MIN_DELTA = 5;
const GRANT_MAX_DELTA = 15;
const GRANT_FULL_SHARE = 0.2;

function clampRelation(value) {
  const number = Number(value) || 0;
  return Math.max(RELATION_MIN, Math.min(RELATION_MAX, Math.round(number * 100) / 100));
}

function decayRelation(value) {
  const decayed = Number(value || 0) * (1 - RELATION_DECAY_SHARE);
  return Math.abs(decayed) < RELATION_ZERO_EPSILON ? 0 : clampRelation(decayed);
}

// Grant: +5 do +15 prema udjelu iznosa u budzetu primaoca (pun bonus od 20% budzeta).
function resolveGrantRelationDelta(amount, recipientBudget) {
  const budget = Math.max(1, Number(recipientBudget) || 0);
  const share = Math.max(0, Number(amount) || 0) / budget;
  return Math.round(GRANT_MIN_DELTA + (GRANT_MAX_DELTA - GRANT_MIN_DELTA) * Math.min(1, share / GRANT_FULL_SHARE));
}

function relationPair(left, right) {
  const a = Number(left);
  const b = Number(right);
  return a < b ? [a, b] : [b, a];
}

function relationKey(left, right) {
  return relationPair(left, right).join(':');
}

const RELATION_LEVELS = Object.freeze([
  { min: 50, key: 'friendly', label: 'Prijateljski' },
  { min: 15, key: 'warm', label: 'Dobri' },
  { min: -15, key: 'neutral', label: 'Neutralni' },
  { min: -50, key: 'cold', label: 'Hladni' },
  { min: -Infinity, key: 'hostile', label: 'Neprijateljski' }
]);

function resolveRelationLevel(value) {
  return RELATION_LEVELS.find((level) => Number(value || 0) >= level.min);
}

export {
  GRANT_FULL_SHARE,
  NEIGHBOR_START_RELATION,
  RELATION_DECAY_SHARE,
  RELATION_DELTAS,
  RELATION_LEVELS,
  RELATION_MAX,
  RELATION_MIN,
  clampRelation,
  decayRelation,
  relationKey,
  relationPair,
  resolveGrantRelationDelta,
  resolveRelationLevel
};
