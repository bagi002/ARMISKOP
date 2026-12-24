import { assessSecessionWar } from './independenceWarPolicy.js';

// Politika proglasenja nezavisnosti i odgovora konfederacije (REQ-SW-523..526, REQ-SW-1120).
const INDEPENDENCE_STATUS = Object.freeze({
  AWAITING: 'awaiting_response',
  WAR: 'war',
  PEACEFUL: 'peaceful',
  RESOLVED: 'resolved'
});

const PASSAGE_TURNS = Object.freeze({ min: 4, max: 12 });
const SPLIT_PERCENT = Object.freeze({ min: 10, max: 50 });
// Issue #322 (potvrda vlasnika): republici prelazi 10 procentnih poena vise jedinica, i u miru i u ratu.
const SECESSION_SPLIT_BONUS_PERCENT = 10;
// Udio koji stvarno prelazi republici: procenat iz mandata/odgovora + bonus, najvise 100%.
function withSecessionSplitBonus(percent) {
  return Math.min(100, Math.max(0, Number(percent) || 0) + SECESSION_SPLIT_BONUS_PERCENT);
}
// Istek prolaza nezavisnosti (REQ-SW-1120): bilo 50%, sa bonusom 60%.
const EXPIRY_SPLIT_PERCENT = withSecessionSplitBonus(50);
// KF se otcjepljenju opire jace nego ustupcima (REQ-SW-745): rat vec ispod -10, osim kada je
// clanica dovoljno jaka da je rat preskup (warThresholdShift iz memberLeveragePolicy spusta prag).
const WAR_RELATION_THRESHOLD = -10;

function requirePassageTurns(value) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < PASSAGE_TURNS.min || number > PASSAGE_TURNS.max) {
    return {
      error: `Broj poteza prolaza mora biti cio broj od ${PASSAGE_TURNS.min} do ${PASSAGE_TURNS.max} (obavezan unos).`
    };
  }
  return { value: number };
}

function requireSplitPercent(value) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < SPLIT_PERCENT.min || number > SPLIT_PERCENT.max) {
    return {
      error: `Procenat raspada jedinica mora biti cio broj od ${SPLIT_PERCENT.min} do ${SPLIT_PERCENT.max} (obavezan unos).`
    };
  }
  return { value: number };
}

// AI: los odnos -> rat; mirno samo ako su u mandatu uneseni N i %.
// warThresholdShift (REQ-SW-671): snaga/separatizam republike pomjeraju prag rata (+ vise rata, − vise mira).
// force (REQ-SW-760): odnos snaga i manjina odlucuju prije odnosa; bez njega vazi samo prag odnosa.
function decideIndependenceResponse({ relation, warThresholdShift = 0, force = null }, params = {}) {
  const assessed = force ? assessSecessionWar({ relation, force }) : null;
  if (assessed && !assessed.peaceful) return { response: 'war', reason: assessed.reason };
  const warBelow = Number(params.warRelationThreshold ?? WAR_RELATION_THRESHOLD) + (Number(warThresholdShift) || 0);
  if (!assessed && relation < warBelow) {
    return {
      response: 'war',
      reason: `odnos ${Math.round(relation)} < ${warBelow}, rat`
    };
  }
  const turns = requirePassageTurns(params.independencePassageTurns ?? params.passageTurns);
  const percent = requireSplitPercent(params.independenceSplitPercent ?? params.splitPercent);
  if (turns.error || percent.error) {
    return {
      response: 'war',
      reason: `odnos ${Math.round(relation)} dozvoljava mir, ali nisu uneseni uslovi prolaza/raspada u mandatu`
    };
  }
  return {
    response: 'peaceful',
    passageTurns: turns.value,
    splitPercent: percent.value,
    reason: assessed ? `${assessed.reason}, mirno rješenje` : `odnos ${Math.round(relation)} >= ${warBelow}, mirno rješenje`
  };
}

function splitPersonnel(personnel, percent) {
  const total = Math.max(0, Math.floor(Number(personnel) || 0));
  const ratio = Math.min(100, Math.max(0, Number(percent) || 0));
  const leaving = Math.floor((total * ratio) / 100);
  return { kept: total - leaving, leaving };
}

function splitQuantity(quantity, percent) {
  const total = Math.max(0, Math.floor(Number(quantity) || 0));
  const ratio = Math.min(100, Math.max(0, Number(percent) || 0));
  const leaving = Math.floor((total * ratio) / 100);
  return { kept: total - leaving, leaving };
}

export {
  EXPIRY_SPLIT_PERCENT,
  INDEPENDENCE_STATUS,
  PASSAGE_TURNS,
  SECESSION_SPLIT_BONUS_PERCENT,
  SPLIT_PERCENT,
  WAR_RELATION_THRESHOLD,
  decideIndependenceResponse,
  requirePassageTurns,
  requireSplitPercent,
  splitPersonnel,
  splitQuantity,
  withSecessionSplitBonus
};
