import { TECH } from './companyConstants.js';

// Vrijeme u kome se model moze pojaviti (REQ-SW-1488). Stvarne godine vaze za partije od 1936; svijet sa ranijim
// kalendarom (npr. fantasy) krece od naoruzanja iz 1945. i napreduje istom brzinom.
const MODEL_ERA = Object.freeze({ firstYear: 1936, fantasyStartYear: 1945, maxHeadStartYears: 5, fullHeadStartTech: 0.8 });
const MONTHS_PER_TURN = 3;
// Pocetna ponuda po poziciji: koliko godina smije kasniti za najnovijim modelom.
const SEED_MODEL_AGE_YEARS = Object.freeze({ premium: 0, standard: 1, economy: 10 });

function resolveYearAt(timeline, turn = timeline.turn) {
  const months = Number(timeline.year) * 12 + (Number(timeline.month ?? 1) - 1) + (Number(turn) - Number(timeline.turn)) * MONTHS_PER_TURN;
  return Math.floor(months / 12);
}

function resolveCatalogYear(timeline, turn = timeline.turn) {
  const year = resolveYearAt(timeline, turn);
  const startYear = Number(timeline.startYear ?? timeline.year);
  return startYear < MODEL_ERA.firstYear ? MODEL_ERA.fantasyStartYear + (year - startYear) : year;
}

// Samo firma sa najvise znanja u kategoriji smije da pretekne stvarnu godinu, najvise pet godina uz znanje 0,8.
function resolveHeadStart(competencies, companyId, category) {
  const levels = competencies.filter((entry) => entry.category === category);
  const own = Number(levels.find((entry) => entry.companyId === companyId)?.techLevel ?? 0);
  const best = Math.max(0, ...levels.filter((entry) => entry.companyId !== companyId).map((entry) => Number(entry.techLevel)));
  if (own <= best) return 0;
  const share = Math.min(1, Math.max(0, (own - TECH.primary) / (MODEL_ERA.fullHeadStartTech - TECH.primary)));
  return Math.round(share * MODEL_ERA.maxHeadStartYears);
}

export { MODEL_ERA, SEED_MODEL_AGE_YEARS, resolveCatalogYear, resolveHeadStart, resolveYearAt };
