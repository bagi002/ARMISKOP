import { ENGINEER_CAREER_TURNS } from '../../../shared/education/engineerPolicy.js';

// Filteri izbora kandidata za funkciju u vladi (REQ-SW-1313, Issue #748): ime, najveći staž i perk resora.
// Izbor staža i perka se pamti u pregledaču, pa važi za sljedeće imenovanje.
const STORAGE_KEY = 'armiskop.candidateFilter';
const EMPTY_FILTER = Object.freeze({ maxServedTurns: null, onlyMatching: false });

function turnsWord(count) {
  return count % 10 === 1 && count % 100 !== 11 ? 'potez' : 'poteza';
}

// Staž: potezi od diplome; stariji zapis bez staža ga izvodi iz poteza do penzije.
function resolveServedTurns(candidate) {
  const retirement = candidate?.retirement;
  if (retirement?.servedTurns !== undefined && retirement?.servedTurns !== null) return Number(retirement.servedTurns);
  if (retirement?.remainingTurns !== undefined && retirement?.remainingTurns !== null) {
    return Math.max(0, ENGINEER_CAREER_TURNS - Number(retirement.remainingTurns));
  }
  return null;
}

function describeServedTurns(candidate) {
  const served = resolveServedTurns(candidate);
  return served === null ? null : `U službi ${served} ${turnsWord(served)}`;
}

function normalizeCandidateFilter(value) {
  const raw = value?.maxServedTurns;
  const number = Number(raw);
  const maxServedTurns = raw === null || raw === undefined || raw === '' || !Number.isFinite(number)
    ? null
    : Math.min(ENGINEER_CAREER_TURNS, Math.max(0, Math.round(number)));
  return { maxServedTurns, onlyMatching: Boolean(value?.onlyMatching) };
}

function readCandidateFilter() {
  try {
    return normalizeCandidateFilter(JSON.parse(globalThis.localStorage?.getItem(STORAGE_KEY) ?? 'null'));
  } catch {
    return { ...EMPTY_FILTER };
  }
}

function writeCandidateFilter(filter) {
  try {
    globalThis.localStorage?.setItem(STORAGE_KEY, JSON.stringify(normalizeCandidateFilter(filter)));
  } catch {
    // Pregledač bez skladišta: filter važi do zatvaranja izbora.
  }
}

function isCandidateFilterActive(filter, { isPremier = false } = {}) {
  return filter.maxServedTurns !== null || (filter.onlyMatching && !isPremier);
}

// Kandidat bez podatka o stažu ostaje vidljiv; premijer nema perk resora, pa za njega taj filter ne važi.
function filterCandidateRows(rows, { query = '', maxServedTurns = null, onlyMatching = false } = {}, { isPremier = false } = {}) {
  const needle = query.trim().toLowerCase();
  return rows.filter(({ candidate, matching }) => {
    if (needle && !candidate.fullName.toLowerCase().includes(needle)) return false;
    const served = resolveServedTurns(candidate);
    if (maxServedTurns !== null && served !== null && served > maxServedTurns) return false;
    return !(onlyMatching && !isPremier && !matching);
  });
}

export {
  EMPTY_FILTER, describeServedTurns, filterCandidateRows, isCandidateFilterActive, normalizeCandidateFilter, readCandidateFilter,
  resolveServedTurns, writeCandidateFilter
};
