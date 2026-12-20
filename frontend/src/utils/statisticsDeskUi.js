import { formatTurnLabel, summarizeValues } from './statisticsUi.js';

const LINE_STROKES = [undefined, '7 4', '3 3', '9 3 2 3', '2 5'];

function readStatisticsComparison(params, states, key = 'compare') {
  const value = params.get(key);
  if (value === null) return null;
  const valid = new Set(states.map(({ id }) => Number(id)));
  return [...new Set(value.split(',').filter(Boolean).map(Number).filter((id) => valid.has(id)))];
}

function statisticsComparisonSearch(params, ids, key = 'compare') {
  const next = new URLSearchParams(params);
  if (ids == null) next.delete(key);
  else next.set(key, ids.length ? ids.join(',') : 'none');
  return next;
}

function describeStatisticsPeriod(turns) {
  const first = turns[0];
  const last = turns.at(-1);
  if (!first) return 'Nema završenih poteza';
  if (first === last) return `Potez ${last.turnNumber} · ${formatTurnLabel(last)}`;
  return `Potezi ${first.turnNumber}–${last.turnNumber} · ${formatTurnLabel(first)} – ${formatTurnLabel(last)}`;
}

function resolveSeriesValue(line, value, format) {
  if (value !== undefined && value !== null) return format(value);
  return (line.hasSnapshots ?? line.values.size > 0) ? 'Nedostupno' : 'Nema serije';
}

function statisticsSummaryRow(series, line, readValue, desk) {
  return {
    id: line.key,
    label: line.label,
    color: line.color,
    summary: summarizeValues(series, readValue),
    missingLabel: desk && line.values.size === 0 ? resolveSeriesValue(line, undefined, String) : null
  };
}

function carryStatisticsComparison(current, next) {
  for (const key of ['compare', 'view', 'breakdown', 'scope', 'share', 'armies']) {
    if (current.has(key)) next.set(key, current.get(key));
  }
  return next;
}

function statisticsSearchValue(params, key, value, defaultValue) {
  const next = new URLSearchParams(params);
  if (value === defaultValue) next.delete(key);
  else next.set(key, value);
  return next;
}

function statisticsPointsRuns(points) {
  const runs = [];
  let current = [];
  for (const point of points) {
    if (point) current.push(point);
    else if (current.length) {
      runs.push(current);
      current = [];
    }
  }
  if (current.length) runs.push(current);
  return runs;
}

function statisticsLineDash(index) {
  return LINE_STROKES[index % LINE_STROKES.length];
}

export {
  carryStatisticsComparison, describeStatisticsPeriod, readStatisticsComparison, resolveSeriesValue,
  statisticsComparisonSearch, statisticsLineDash, statisticsPointsRuns, statisticsSearchValue, statisticsSummaryRow
};
