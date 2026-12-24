import { pickPlural } from '../../../shared/naming/plural.js';
import { formatSettlementAmount } from './stateSettlementDeskUi.js';

// Kasa kroz posljednjih 12 poteza i procjena sljedećeg (REQ-SW-1449). Istorija je iz Statistike, a procjena iz iste
// računice kao traka Ekonomije.
const HISTORY_TURNS = 12;
const MIN_CHART_POINTS = 3;
const HEIGHT = 100;

function listCashPoints({ statistics, stateId, turnNumber, settlement }) {
  const series = statistics?.states?.find((entry) => Number(entry.id) === Number(stateId))?.series ?? [];
  const points = series.filter((point) => point.turnNumber < turnNumber && Number.isFinite(point.budget))
    .sort((left, right) => left.turnNumber - right.turnNumber)
    .map((point) => ({ turn: point.turnNumber, value: point.budget, label: `Potez ${point.turnNumber}` }));
  if (settlement.budget !== null) points.push({ turn: turnNumber, value: settlement.budget, label: `Potez ${turnNumber}, sada` });
  const shown = points.slice(-HISTORY_TURNS);
  if (settlement.after !== null) shown.push({ turn: turnNumber + 1, value: settlement.after, label: `Potez ${turnNumber + 1}, procjena`, isEstimate: true });
  return shown;
}

function describeCash(points) {
  const actual = points.filter((point) => !point.isEstimate);
  const estimate = points.find((point) => point.isEstimate);
  const [first, last] = [actual[0], actual.at(-1)];
  const parts = last ? [`Od poteza ${first.turn} do ${last.turn} kasa je išla od ${first.text} do ${last.text}.`] : [];
  if (estimate) parts.push(`Procjena za potez ${estimate.turn} je ${estimate.text}.`);
  const negative = points.filter((point) => point.isNegative);
  if (negative.length) parts.push(`Kasa je u minusu: ${negative.map((point) => point.label.toLowerCase()).join('; ')}.`);
  return parts.join(' ');
}

// x i y su procenti površine grafikona. Nula je uvijek u opsegu kad je neka vrijednost u minusu.
function buildCashHistory(input) {
  const raw = listCashPoints(input);
  const values = raw.map((point) => point.value);
  const hasNegative = values.some((value) => value < 0);
  const [low, high] = [Math.min(...values, ...(hasNegative ? [0] : [])), Math.max(...values, ...(hasNegative ? [0] : []))];
  const pad = (high - low || Math.abs(high) || 1) * 0.1;
  const [bottom, top] = [low - pad, high + pad];
  const yOf = (value) => HEIGHT - ((value - bottom) / (top - bottom)) * HEIGHT;
  const points = raw.map((point, index) => ({
    ...point, text: formatSettlementAmount(point.value), isNegative: point.value < 0,
    x: raw.length > 1 ? (index / (raw.length - 1)) * 100 : 50, y: yOf(point.value)
  }));
  const actual = points.filter((point) => !point.isEstimate);
  const estimate = points.find((point) => point.isEstimate) ?? null;
  const toLine = (list) => list.map(({ x, y }) => `${x.toFixed(2)},${y.toFixed(2)}`).join(' ');
  return {
    points,
    hasChart: actual.length >= MIN_CHART_POINTS,
    line: toLine(actual),
    estimateLine: estimate && actual.length ? toLine([actual.at(-1), estimate]) : '',
    zero: hasNegative ? yOf(0) : null,
    high: formatSettlementAmount(high), low: formatSettlementAmount(low), highY: yOf(high), lowY: yOf(low),
    summary: describeCash(points)
  };
}

const TURNS = ['potez', 'poteza', 'poteza'];
const inTurns = (count) => `${count} ${pickPlural(count, TURNS)}`;

// target: { city } otvara fabrike grada, { duty } obavezu.
function describeSuggestion(option) {
  const cost = formatSettlementAmount(option.cost);
  const gain = `${formatSettlementAmount(option.gain, true)} po potezu`;
  if (option.kind === 'repay') {
    return {
      key: `repay-${option.debtKind}-${option.debtId}`, gain, duty: `${option.debtKind}-${option.debtId}`, action: 'Otvori kredit',
      title: `Vrati kredit prije roka: ${option.lenderName}`,
      detail: `Platiš ${cost} odmah i ne plaćaš ratu još ${inTurns(option.turns)}.`
    };
  }
  const payback = `Košta ${cost} i vraća se za ${inTurns(Math.ceil(option.cost / option.gain))}.`;
  return option.kind === 'build'
    ? { key: 'build', gain, city: option, action: 'Otvori grad', title: `Nova fabrika: ${option.cityName}`, detail: payback }
    : { key: 'upgrade', gain, city: option, action: 'Otvori grad', title: `Nivo ${option.level}: ${option.factoryName}, ${option.cityName}`, detail: payback };
}

export { buildCashHistory, describeSuggestion };
