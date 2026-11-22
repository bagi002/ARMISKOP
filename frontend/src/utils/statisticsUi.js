import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';
import { formatGdpPerCapita } from './stateGdpUi.js';
import { EXTRA_STATE_METRICS } from './statisticsExtraMetrics.js';

// Kategorijska paleta grafikona dizajn sistema (REQ-SW-591): fiksan redosled, provjerena na tamnoj podlozi igre
// (svjetlina, hroma, razlikovanje za daltoniste i kontrast >= 3:1). Drzave i dalje nose svoju boju.
const SERIES_PALETTE = Object.freeze(['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#0ca30c', '#9085e9', '#e66767']);

const STATE_METRICS = [
  {
    key: 'territory',
    group: 'society',
    label: 'Teritorija',
    format: (value) => `${formatRoundedNumber(value)} km2`,
    note: 'Povrsina koju drzava drzi na kraju poteza (konfederacija: zbir clanica).'
  },
  {
    key: 'population',
    group: 'society',
    label: 'Stanovnistvo',
    format: (value) => formatRoundedNumber(value),
    note: 'Stanovnici svih gradova drzave. "Po nacionalnosti" prikazuje sastav drzave ili celog sveta na istom grafikonu.'
  },
  {
    key: 'armyPoints',
    group: 'military',
    label: 'Poeni vojske',
    format: (value) => formatRoundedNumber(value),
    note: 'Zbir poena naoruzanja svih vojski drzave.'
  },
  {
    key: 'budget',
    group: 'economy',
    label: 'Stanje kase',
    format: (value) => formatRoundedCurrency(value),
    note: 'Novac drzave na kraju poteza. Pad znaci da drzava trosi vise nego sto zaradjuje.'
  },
  {
    key: 'income',
    group: 'economy',
    label: 'Prihod po potezu',
    format: (value) => formatRoundedCurrency(value),
    note: 'Bruto prihod ostvaren u potezu: teritorija, porez gradova i profit fabrika. Konfederacija prikazuje doprinose '
      + 'koje je primila od clanica. Potezi pre uvodjenja ovog pokazatelja nemaju vrednost.'
  },
  {
    key: 'gdpPerCapita',
    group: 'economy',
    label: 'BDP po stanovniku',
    format: (value) => formatGdpPerCapita(value),
    note: 'Prihod po potezu podeljen brojem stanovnika drzave u tom potezu (konfederacija: doprinosi / stanovnici clanica). '
      + 'Potezi bez prihoda ili bez stanovnika nemaju vrednost.'
  },
  {
    key: 'knowledgeIndex',
    group: 'society',
    label: 'Indeks znanja',
    format: (value) => formatRoundedNumber(value),
    note: 'Univerziteti (10 + 5 po nivou, samo neokupirani gradovi) i inzenjeri koji rade u drzavi (2 + nivo). '
      + 'Konfederacija: zbir clanica. Visok indeks privlaci inzenjere, a nizak (ispod 50% svetskog proseka) ih tera da odu. '
      + 'Potezi pre uvodjenja ovog pokazatelja nemaju vrednost.'
  },
  ...EXTRA_STATE_METRICS
];

function hasValue(value) {
  return value !== null && value !== undefined;
}

const CATEGORY_MODES = [
  { key: 'points', label: 'Poeni', format: (value) => formatRoundedNumber(value) },
  { key: 'quantity', label: 'Broj komada', format: (value) => formatRoundedNumber(value) }
];

function paletteColor(index) {
  return SERIES_PALETTE[index % SERIES_PALETTE.length];
}

function formatTurnLabel(turn) {
  return `${String(turn.month).padStart(2, '0')}/${turn.year}`;
}

// Vrednosti serije po potezu: Map(turnNumber -> broj); potez bez vrednosti (null) se preskace.
function seriesValues(series, readValue) {
  return new Map(series.filter((point) => hasValue(readValue(point))).map((point) => [point.turnNumber, Number(readValue(point))]));
}

function categoryLines(series, categories, mode) {
  return categories.map((category, index) => ({
    key: category.key,
    label: category.label,
    color: paletteColor(index),
    values: seriesValues(series, (point) => point.categories?.[category.key]?.[mode] ?? 0)
  }));
}

// Poslednja vrednost, promena od prethodnog poteza i od prvog snimka (samo potezi sa vrednoscu).
function summarizeValues(series, readValue) {
  const points = series.filter((point) => hasValue(readValue(point)));
  if (points.length === 0) return { current: 0, sincePrevious: 0, sinceStart: 0 };
  const current = Number(readValue(points.at(-1)));
  const previous = points.length > 1 ? Number(readValue(points.at(-2))) : current;
  return { current, sincePrevious: current - previous, sinceStart: current - Number(readValue(points[0])) };
}

export {
  CATEGORY_MODES,
  STATE_METRICS,
  categoryLines,
  formatTurnLabel,
  paletteColor,
  seriesValues,
  summarizeValues
};
