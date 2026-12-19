import { formatRoundedNumber } from './displayNumber.js';
import { MAX_NATIONALITY_SLICES } from './nationalityUi.js';
import { paletteColor } from './statisticsUi.js';

const WORLD_KEY = 'world';
const OTHERS_KEY = 'others';
const OTHERS_COLOR = '#6b7a90';

const NATIONALITY_MODES = [
  { key: 'count', label: 'Broj stanovnika', unit: 'stanovnika', format: (value) => formatRoundedNumber(value) },
  {
    key: 'share',
    label: 'Udio %',
    unit: '% stanovnika',
    format: (value) => `${Number(value ?? 0).toLocaleString('sr-RS', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`
  }
];

function addInto(target, record) {
  Object.entries(record).forEach(([id, count]) => {
    target[id] = (target[id] ?? 0) + Number(count);
  });
}

// Snimci sastava izabrane drzave ili celog sveta (zbir drzava koje nisu konfederacije); potezi bez sastava se preskacu.
function resolveNationalitySeries(states, selection) {
  if (selection !== WORLD_KEY) {
    const state = states.find((candidate) => String(candidate.id) === String(selection));
    return (state?.series ?? []).filter((point) => point.nationalities).map(({ turnNumber, nationalities }) => ({ turnNumber, nationalities }));
  }
  const byTurn = new Map();
  states.filter((state) => !state.isConfederation).forEach((state) => {
    state.series.filter((point) => point.nationalities).forEach((point) => {
      if (!byTurn.has(point.turnNumber)) byTurn.set(point.turnNumber, {});
      addInto(byTurn.get(point.turnNumber), point.nationalities);
    });
  });
  return [...byTurn.entries()].sort(([left], [right]) => left - right).map(([turnNumber, nationalities]) => ({ turnNumber, nationalities }));
}

function totalOf(record) {
  return Object.values(record).reduce((sum, count) => sum + Number(count), 0);
}

// Grupe za prikaz: do 8 nacionalnosti po poslednjem snimku; vise od toga -> 7 najbrojnijih + "Ostali".
function resolveNationalityGroups(series, nationalities) {
  const latest = series.at(-1)?.nationalities ?? {};
  const ids = new Set(series.flatMap((point) => Object.keys(point.nationalities)));
  const ranked = [...ids].sort((left, right) => (latest[right] ?? 0) - (latest[left] ?? 0));
  const visible = ranked.length > MAX_NATIONALITY_SLICES ? ranked.slice(0, MAX_NATIONALITY_SLICES - 1) : ranked;
  const hidden = ranked.slice(visible.length);
  const groups = visible.map((id, index) => {
    const info = nationalities.find((entry) => String(entry.id) === id);
    return { key: id, label: info?.name ?? `Nacionalnost #${id}`, color: info?.color || paletteColor(index), ids: [id] };
  });
  if (hidden.length > 0) groups.push({ key: OTHERS_KEY, label: `Ostali (${hidden.length})`, color: OTHERS_COLOR, ids: hidden });
  return groups;
}

function groupValue(point, group, mode) {
  const count = group.ids.reduce((sum, id) => sum + Number(point.nationalities[id] ?? 0), 0);
  if (mode !== 'share') return count;
  const total = totalOf(point.nationalities);
  return total > 0 ? (count / total) * 100 : 0;
}

// Linije grafikona i redovi tabele (series u formatu { turnNumber, value }) po grupi nacionalnosti.
function buildNationalityLines(series, groups, mode) {
  return groups.map((group) => ({
    key: group.key,
    label: group.label,
    color: group.color,
    points: series.map((point) => ({ turnNumber: point.turnNumber, value: groupValue(point, group, mode) }))
  }));
}

// Kriske donuta za poslednji snimak (format buildNationalitySlices).
function buildLatestSlices(series, groups, homeId) {
  const latest = series.at(-1);
  if (!latest) return { slices: [], total: 0, homePercent: 0 };
  const total = totalOf(latest.nationalities);
  const slices = groups.map((group) => {
    const population = groupValue(latest, group, 'count');
    return {
      key: group.key,
      label: group.label,
      color: group.color,
      population,
      percent: total > 0 ? (population / total) * 100 : 0,
      isHome: String(homeId) === group.key
    };
  }).filter((slice) => slice.population > 0);
  const home = Number(latest.nationalities[String(homeId)] ?? 0);
  return { slices, total, homePercent: total > 0 ? (home / total) * 100 : 0 };
}

export {
  NATIONALITY_MODES,
  WORLD_KEY,
  buildLatestSlices,
  buildNationalityLines,
  resolveNationalityGroups,
  resolveNationalitySeries
};
