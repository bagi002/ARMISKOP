import { formatPopulation } from './cityEconomyUi';

// Redoslijed i oznake tabele gradova na ekranu Narod (REQ-SW-1333, REQ-SW-1457).
function compareCities(left, right, key, dir) {
  const factor = dir === 'asc' ? 1 : -1;
  if (key === 'name') return String(left.name ?? '').localeCompare(String(right.name ?? ''), 'sr') * factor;
  if (key === 'population') return ((Number(left.population) || 0) - (Number(right.population) || 0)) * factor;
  if (key === 'universities') {
    const countDiff = (Number(left.universityCount) || 0) - (Number(right.universityCount) || 0);
    if (countDiff !== 0) return countDiff * factor;
    return ((Number(left.universityLevelTotal) || 0) - (Number(right.universityLevelTotal) || 0)) * factor;
  }
  return ((Number(left.unemploymentPercent) || 0) - (Number(right.unemploymentPercent) || 0)) * factor;
}

function resolveDeltaText(lastChange) {
  const value = Math.round(Number(lastChange) || 0);
  if (value === 0) return null;
  const sign = value > 0 ? '+' : '−';
  return { text: `${sign}${formatPopulation(Math.abs(value))}`, tone: value > 0 ? 'is-up' : 'is-down' };
}

function unemploymentTone(value) {
  const percent = Number(value) || 0;
  if (percent >= 30) return 'is-bad';
  if (percent >= 15) return 'is-warn';
  return 'is-good';
}

export { compareCities, resolveDeltaText, unemploymentTone };
