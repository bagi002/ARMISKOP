import { resolveHhi } from '../companies/portfolioPolicy.js';
import { indexByTurn, readEvent, rollingEvent, toNumberOrNull } from './industrySeriesShared.js';

// Serije trzista po kategoriji (REQ-SW-182): tokovi iz dogadjaja, stanje ponude iz snimka poteza.
function resolveRollingHhi(eventIndex, turn, category, companies) {
  const units = companies.map((company) => rollingEvent(eventIndex, turn, `c${company.id}|k${category}`, 'order').quantity);
  const total = units.reduce((sum, value) => sum + value, 0);
  return total > 0 ? resolveHhi(units.map((value) => value / total)) : null;
}

function buildFlowPoint(eventIndex, turn, scope) {
  const orders = readEvent(eventIndex, turn, scope, 'order');
  const deliveries = readEvent(eventIndex, turn, scope, 'delivery');
  return {
    orderUnits: orders.quantity,
    orderValue: orders.value,
    avgOrderPrice: orders.quantity > 0 ? orders.value / orders.quantity : null,
    deliveredUnits: deliveries.quantity,
    deliveredValue: deliveries.value,
    cancelledUnits: readEvent(eventIndex, turn, scope, 'cancel').quantity
  };
}

function buildSnapshotPoint(row) {
  return {
    offerCount: toNumberOrNull(row?.offer_count),
    companyCount: toNumberOrNull(row?.company_count),
    avgPrice: toNumberOrNull(row?.avg_price),
    minPrice: toNumberOrNull(row?.min_price),
    avgValueForMoney: toNumberOrNull(row?.avg_value_for_money),
    stockUnits: toNumberOrNull(row?.stock_units),
    capacityUnits: toNumberOrNull(row?.capacity_units),
    backlogUnits: toNumberOrNull(row?.backlog_units)
  };
}

function buildTotalSnapshotPoint(rows) {
  if (rows.length === 0) return buildSnapshotPoint(null);
  const sum = (column) => rows.reduce((total, row) => total + Number(row[column] ?? 0), 0);
  return {
    ...buildSnapshotPoint(null),
    offerCount: sum('offer_count'),
    stockUnits: sum('stock_units'),
    capacityUnits: sum('capacity_units'),
    backlogUnits: sum('backlog_units')
  };
}

// categories: [{ key, label }]; vraca kategorije + stavku "Ukupno" (bez cena, jer se kategorije ne mogu porediti po ceni).
function buildMarketSeries({ turns, categories, companies, marketStats, eventIndex }) {
  const snapshots = indexByTurn(marketStats, (row) => row.category);
  const categorySeries = categories.map((category) => ({
    key: category.key,
    label: category.label,
    series: turns.map((turn) => ({
      turnNumber: turn.turnNumber,
      ...buildFlowPoint(eventIndex, turn.turnNumber, `k${category.key}`),
      ...buildSnapshotPoint(snapshots.get(`${turn.turnNumber}|${category.key}`)),
      hhi: resolveRollingHhi(eventIndex, turn.turnNumber, category.key, companies)
    }))
  }));
  const total = {
    key: 'all',
    label: 'Ukupno',
    series: turns.map((turn) => ({
      turnNumber: turn.turnNumber,
      ...buildFlowPoint(eventIndex, turn.turnNumber, 'all'),
      avgOrderPrice: null,
      ...buildTotalSnapshotPoint(marketStats.filter((row) => Number(row.turn_number) === turn.turnNumber)),
      hhi: null
    }))
  };
  return [total, ...categorySeries];
}

export { buildMarketSeries };
