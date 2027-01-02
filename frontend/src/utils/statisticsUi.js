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
    unit: 'km²',
    format: (value) => `${formatRoundedNumber(value)} km²`,
    note: 'Površina koju država drži na kraju poteza (konfederacija: zbir članica).'
  },
  {
    key: 'population',
    group: 'society',
    label: 'Stanovništvo',
    unit: 'stanovnika',
    format: (value) => formatRoundedNumber(value),
    note: 'Stanovnici svih gradova države. „Po nacionalnosti“ prikazuje sastav države ili cijelog svijeta na istom grafikonu.'
  },
  {
    key: 'armyPoints',
    group: 'military',
    label: 'Poeni vojske',
    unit: 'poena',
    format: (value) => formatRoundedNumber(value),
    note: 'Zbir poena naoružanja svih vojski države.'
  },
  {
    key: 'budget',
    group: 'economy',
    label: 'Stanje kase',
    unit: 'EUR',
    format: (value) => formatRoundedCurrency(value),
    note: 'Novac države na kraju poteza. Pad znači da država troši više nego što zarađuje.'
  },
  {
    key: 'income',
    group: 'economy',
    label: 'Prihod po potezu',
    unit: 'EUR',
    format: (value) => formatRoundedCurrency(value),
    note: 'Bruto prihod ostvaren u potezu: teritorija, porez gradova, profit fabrika, razvojne kompanije i porez iseljenika. Konfederacija prikazuje doprinose '
      + 'koje je primila od članica. Potezi prije uvođenja ovog pokazatelja nemaju vrijednost.'
  },
  {
    key: 'gdpPerCapita',
    group: 'economy',
    label: 'BDP po stanovniku',
    unit: 'EUR po stanovniku',
    format: (value) => formatGdpPerCapita(value),
    note: 'Bruto prihod države u potezu podijeljen brojem stanovnika. Konfederacija ima cijeli BDP svih svojih članica, a ne samo '
      + 'njihove doprinose. Potezi bez prihoda ili bez stanovnika nemaju vrijednost.'
  },
  {
    key: 'knowledgeIndex',
    group: 'society',
    label: 'Indeks znanja',
    unit: 'bodova',
    format: (value) => formatRoundedNumber(value),
    note: 'Univerziteti (10 + 5 po nivou, samo neokupirani gradovi) i svi inženjeri u državi, i bez posla (1,25 × nivo). '
      + 'Konfederacija: zbir članica. Visok indeks privlači inženjere, a nizak (ispod 50% svjetskog prosjeka) ih tjera da odu. '
      + 'Potezi prije uvođenja ovog pokazatelja nemaju vrijednost.'
  },
  ...EXTRA_STATE_METRICS
];

function hasValue(value) {
  return value !== null && value !== undefined;
}

const CATEGORY_MODES = [
  { key: 'points', label: 'Poeni', unit: 'poena', format: (value) => formatRoundedNumber(value) },
  { key: 'quantity', label: 'Broj komada', unit: 'komada', format: (value) => formatRoundedNumber(value) }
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
