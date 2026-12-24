import { hasMeaningfulLead } from './occupationLeadPolicy.js';

// Mir iz vlade (REQ-SW-420, REQ-SW-421): kada je rat izgubljen i kada se ponuda prekida vatre prihvata.
// history: teritorija drzave po potezima, od najstarijeg ka najnovijem ([{ turnNumber, territory }]).
function countLosingStreak(history) {
  let streak = 0;
  for (let index = history.length - 1; index > 0; index -= 1) {
    if (history[index].territory < history[index - 1].territory) streak += 1;
    else break;
  }
  return streak;
}

function territoryAt(history, turnNumber) {
  const before = history.filter((entry) => entry.turnNumber <= turnNumber);
  return (before[before.length - 1] ?? history[0])?.territory ?? null;
}

// input = { history, warStartTurn, militaryBalance }; vraca { lost, cashStrained, reasons, streak, lostPercent }.
// Kasa u minusu nije sama "poraz" — inace pobjednik sa privremenim minusom prihvata CF (REQ-SW-563).
function assessWar(input, params) {
  const streak = countLosingStreak(input.history);
  const start = territoryAt(input.history, input.warStartTurn);
  const now = input.history[input.history.length - 1]?.territory ?? null;
  const lostPercent = start > 0 && now !== null ? Math.max(0, ((start - now) / start) * 100) : 0;
  const territorial = [];
  if (streak >= params.losingTurns) territorial.push(`gubi teritoriju ${streak} poteza zaredom`);
  if (lostPercent > params.lostTerritoryPercent) {
    territorial.push(`izgubljeno ${Math.round(lostPercent)}% teritorije od početka rata`);
  }
  const cashStrained = input.militaryBalance < 0;
  const reasons = cashStrained ? [...territorial, 'kasa Vojska je u minusu'] : [...territorial];
  return {
    lost: territorial.length > 0,
    cashStrained,
    reasons,
    streak,
    lostPercent: Math.round(lostPercent * 10) / 10
  };
}

// Drzava dobija teritoriju kada je sada ima vise nego prije zadatog broja poteza.
function isGainingTerritory(history, turns) {
  if (history.length < 2) return false;
  const now = history[history.length - 1];
  const past = history[Math.max(0, history.length - 1 - turns)];
  return now.territory > past.territory;
}

// Vojna nadmoc: nasi poeni / njihovi; null bez podataka.
function hasForceLead(ourPoints, theirPoints, ratio = 1.25) {
  const ours = Math.max(0, Number(ourPoints) || 0);
  const theirs = Math.max(0, Number(theirPoints) || 0);
  if (ours <= 0) return false;
  if (theirs <= 0) return ours > 0;
  return ours >= theirs * ratio;
}

// Nadmoc uz koju se rat ne smatra izgubljenim zbog nekoliko poteza bez napretka ili gubitka rubnih celija (REQ-SW-763).
const DECISIVE_LEAD_RATIO = 3;

function hasDecisiveLead(ourPoints, theirPoints) {
  return hasForceLead(ourPoints, theirPoints, DECISIVE_LEAD_RATIO);
}

// Bez ministra spoljnih poslova: prihvata kada gubi rat ili stagnira bez stvarne prednosti.
// Stvarna prednost na terenu / snazi uvijek ide ispred "poraza" / minus kase (REQ-SW-547, REQ-SW-563, REQ-SW-565).
function decideCeasefireOffer({ history, assessment, weHold = 0, theyHold = 0, ourPoints = 0, theirPoints = 0 }, params) {
  const holdUs = Math.max(0, Number(weHold) || 0);
  const holdThem = Math.max(0, Number(theyHold) || 0);
  if (hasMeaningfulLead(holdUs, holdThem)) {
    return {
      accept: false,
      reason: `držimo prednost na terenu (${holdUs} prema ${holdThem} ćelija); čekamo bolje uslove`
    };
  }
  if (hasForceLead(ourPoints, theirPoints) && holdUs >= holdThem) {
    return {
      accept: false,
      reason: `vojna nadmoć (${Math.round(ourPoints)} prema ${Math.round(theirPoints)} poena); čekamo bolje uslove`
    };
  }
  if (hasDecisiveLead(ourPoints, theirPoints)) {
    return { accept: false, reason: `višestruko smo jači (${Math.round(ourPoints)} prema ${Math.round(theirPoints)} poena); rat nije izgubljen` };
  }
  if (assessment.lost) return { accept: true, reason: `i sami gubimo rat (${assessment.reasons.join('; ')})` };
  if (!isGainingTerritory(history, params.losingTurns)) {
    return { accept: true, reason: `ne dobijamo teritoriju zadnjih ${params.losingTurns} poteza` };
  }
  return { accept: false, reason: `dobijamo teritoriju zadnjih ${params.losingTurns} poteza` };
}

// Gubitnik nudi CF samo ako stvarno tone — ne dok osvaja natrag ili drzi prednost (REQ-SW-563).
function shouldOfferDefeatPeace(assessment, history, occupation, params) {
  if (!assessment?.lost) return false;
  if (isGainingTerritory(history, params.losingTurns)) return false;
  const weHold = Math.max(0, Number(occupation?.weHold) || 0);
  const theyHold = Math.max(0, Number(occupation?.theyHold) || 0);
  if (hasMeaningfulLead(weHold, theyHold)) return false;
  return true;
}

// Mjeseci prekida vatre: potez traje 3 mjeseca.
function ceasefireMonths(turns) {
  return Math.max(3, Math.min(120, Math.round(turns) * 3));
}

export {
  DECISIVE_LEAD_RATIO,
  hasDecisiveLead,
  assessWar,
  ceasefireMonths,
  countLosingStreak,
  decideCeasefireOffer,
  hasForceLead,
  isGainingTerritory,
  shouldOfferDefeatPeace
};
