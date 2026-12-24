import { RELATION_LEVELS, RELATION_MAX, RELATION_MIN, resolveRelationLevel } from '../../../shared/diplomacy/index.js';
import { signedRelation } from './relationsDeskUi.js';

// Skala odnosa u dosijeu (REQ-SW-1450). Granice i nazivi nivoa su iz zajedničkih pravila; x i width su procenti širine.
const SPAN = RELATION_MAX - RELATION_MIN;
const positionOf = (value) => ((Math.max(RELATION_MIN, Math.min(RELATION_MAX, value)) - RELATION_MIN) / SPAN) * 100;
const TONES = Object.freeze({ friendly: 'good', warm: 'good', neutral: 'plain', cold: 'bad', hostile: 'bad' });

const BANDS = Object.freeze([...RELATION_LEVELS].reverse().map((level, index, levels) => {
  const from = Math.max(RELATION_MIN, level.min);
  const to = levels[index + 1]?.min ?? RELATION_MAX;
  return Object.freeze({ key: level.key, label: level.label, tone: TONES[level.key], from, to, width: positionOf(to) - positionOf(from) });
}));

const formatStep = (value) => (value < 1 ? 'manje od 1' : String(Math.round(value)));

// Koliko fali do višeg nivoa i koliko do nižeg. Donja granica još pripada višem nivou, pa se niži računa tek ispod nje.
function describeLevelDistance(value) {
  const index = BANDS.findIndex((band) => band.key === resolveRelationLevel(value).key);
  const [lower, band, upper] = [BANDS[index - 1], BANDS[index], BANDS[index + 1]];
  return [
    upper && { key: 'up', text: `Do nivoa ${upper.label} (od ${signedRelation(upper.from)}) fali ${formatStep(upper.from - value)}.` },
    lower && { key: 'down', text: `Ispod ${signedRelation(band.from)} pada na ${lower.label}.` }
  ].filter(Boolean);
}

function buildRelationScale(row) {
  const next = row.forecast ? Number(row.forecast.next) : null;
  const point = (value) => ({ value, x: positionOf(value), text: signedRelation(value), level: resolveRelationLevel(value).label });
  const now = point(row.value);
  const forecast = Number.isFinite(next) && next !== null ? point(next) : null;
  return {
    bands: BANDS, ticks: [RELATION_MIN, ...BANDS.map((band) => band.to)].map((value) => ({ value, x: positionOf(value), text: signedRelation(value) })),
    now, forecast,
    label: `Sada ${now.text}, ${now.level.toLowerCase()}${forecast ? `. Sljedeći potez ${forecast.text}, ${forecast.level.toLowerCase()}` : ''}`,
    distance: describeLevelDistance(row.value)
  };
}

export { BANDS as RELATION_BANDS, buildRelationScale, positionOf };
