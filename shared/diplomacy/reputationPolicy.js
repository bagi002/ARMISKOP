// Javna reputacija drzave 0..100 (REQ-SW-363); bez zapisa vazi pocetna vrijednost.
const REPUTATION_START = 70;
const REPUTATION_MIN = 0;
const REPUTATION_MAX = 100;

const REPUTATION_DELTAS = Object.freeze({
  treatyBroken: -25,
  allianceRefused: -15,
  contractFulfilled: 2
});

const REPUTATION_RISK_WEIGHT = 0.2;

function clampReputation(value) {
  const number = Number(value);
  if (!Number.isFinite(number)) return REPUTATION_START;
  return Math.max(REPUTATION_MIN, Math.min(REPUTATION_MAX, Math.round(number * 100) / 100));
}

// Dodatak javnom riziku kupca: reputacija ispod pocetne povecava rizik do +0,2.
function resolveReputationRisk(reputation) {
  const value = reputation === undefined || reputation === null ? REPUTATION_START : clampReputation(reputation);
  return REPUTATION_RISK_WEIGHT * Math.max(0, (REPUTATION_START - value) / REPUTATION_START);
}

export { REPUTATION_DELTAS, REPUTATION_MAX, REPUTATION_MIN, REPUTATION_START, clampReputation, resolveReputationRisk };
