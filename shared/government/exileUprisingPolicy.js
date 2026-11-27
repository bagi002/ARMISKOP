// Odluka vlade u egzilu o zahtjevu sponzora za ustanak (REQ-SW-702) i priprema AI vlade (REQ-SW-703).
const EXILE_REFUSE_STRENGTH_RATIO = 0.1;
const EXILE_REFUSE_RELATION = -25;

// Odbija samo kada je ekstremno slaba (poeni < 10% mete) i ima lose odnose sa sponzorom (< -25).
function decideSponsorUprisingRequest({ movementPoints, targetPoints, relation }) {
  const ours = Math.max(0, Number(movementPoints) || 0);
  const theirs = Math.max(0, Number(targetPoints) || 0);
  const ratio = theirs > 0 ? ours / theirs : Infinity;
  const value = Number(relation) || 0;
  if (ratio < EXILE_REFUSE_STRENGTH_RATIO && value < EXILE_REFUSE_RELATION) {
    return {
      accepted: false,
      reason: `Vlada u egzilu odbija ustanak: njena vojska ima ${Math.round(ratio * 100)}% snage mete, a odnos sa sponzorom je ${Math.round(value)}.`
    };
  }
  return { accepted: true, reason: null };
}

// Priprema: AI vlada u egzilu ne dize ustanak dok nema bar minOwnPoints vojnih poena.
function isExileArmyReady(ourPoints, params) {
  const minimum = Math.max(0, Number(params?.minOwnPoints ?? 1) || 0);
  return (Number(ourPoints) || 0) >= minimum;
}

export { EXILE_REFUSE_RELATION, EXILE_REFUSE_STRENGTH_RATIO, decideSponsorUprisingRequest, isExileArmyReady };
