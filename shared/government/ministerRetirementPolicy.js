import { ENGINEER_CAREER_TURNS, resolveRemainingCareerTurns } from '../education/engineerPolicy.js';

// Penzija clana vlade (REQ-SW-1180..1183): depesa o upraznjenoj funkciji i upozorenje pri imenovanju.
// Vijek karijere se ne mijenja (ENGINEER_CAREER_TURNS); ovdje je samo obavjestenje.
const MINISTER_RETIRED_KIND = 'minister_retired';
const MINISTER_RETIREMENT_WARNING_TURNS = 3;

function turnsWord(count) {
  return count % 10 === 1 && count % 100 !== 11 ? 'potez' : 'poteza';
}

// Izgled penzije kandidata ili ministra: staz (potezi od diplome, Issue #748), preostali potezi,
// upozorenje (<= 3) i tekst za prikaz.
function describeRetirementOutlook(graduatedTurn, turnNumber) {
  const remainingTurns = resolveRemainingCareerTurns(graduatedTurn, turnNumber);
  const servedTurns = Math.max(0, Number(turnNumber) - Number(graduatedTurn));
  const warning = remainingTurns <= MINISTER_RETIREMENT_WARNING_TURNS;
  const text = warning
    ? `Odlazi u penziju za ${remainingTurns} ${turnsWord(remainingTurns)}; funkcija će uskoro ostati upražnjena.`
    : `Do penzije: ${remainingTurns} ${turnsWord(remainingTurns)}.`;
  return { remainingTurns, servedTurns, warning, text };
}

function buildMinisterRetirementSummary({ fullName, postLabel }) {
  return `${fullName} (${postLabel}) je otišao u penziju.`;
}

function describeMinisterRetirement(payload) {
  const careerTurns = Number(payload?.careerTurns) || ENGINEER_CAREER_TURNS;
  const who = `${payload?.fullName ?? 'Ministar'} (${payload?.postLabel ?? 'funkcija u vladi'})`;
  return `${who} je otišao u penziju u potezu ${payload?.turn ?? '?'}: dostigao je ${careerTurns} poteza karijere. `
    + 'Funkcija je upražnjena i ne daje bonus dok ne imenuješ novog nosioca.';
}

export {
  MINISTER_RETIRED_KIND,
  MINISTER_RETIREMENT_WARNING_TURNS,
  buildMinisterRetirementSummary,
  describeMinisterRetirement,
  describeRetirementOutlook
};
