import { buildCompanyMoneySeries, indexLedgerByCompany } from './industryCompanyLedgerModel.js';
import { indexByTurn, readEvent, rollingEvent, toNumberOrNull } from './industrySeriesShared.js';

// Serije kompanija za poredjenje (REQ-SW-182, REQ-SW-184): novac iz knjige, dogadjaji po potezu + stanje iz snimka poteza.
function share(part, total) {
  return total > 0 ? part / total : null;
}

function buildCategoryPoints(eventIndex, turn, company, categories) {
  const ordersByCategory = {};
  const shareByCategory = {};
  categories.forEach((category) => {
    ordersByCategory[category.key] = readEvent(eventIndex, turn, `c${company.id}|k${category.key}`, 'order').quantity;
    shareByCategory[category.key] = share(
      rollingEvent(eventIndex, turn, `c${company.id}|k${category.key}`, 'order').quantity,
      rollingEvent(eventIndex, turn, `k${category.key}`, 'order').quantity
    );
  });
  return { ordersByCategory, shareByCategory };
}

// Novac i kredit se ne citaju iz snimka: knjiga daje istu vrednost i za poteze pre uvodjenja snimka.
function buildSnapshotPoint(row) {
  return {
    stockUnits: toNumberOrNull(row?.stock_units),
    stockValue: toNumberOrNull(row?.stock_value),
    backlogUnits: toNumberOrNull(row?.backlog_units),
    capacityUnits: toNumberOrNull(row?.capacity_units),
    productCount: toNumberOrNull(row?.product_count),
    openContracts: toNumberOrNull(row?.open_contracts),
    onTimeRate: toNumberOrNull(row?.on_time_rate),
    goalScore: toNumberOrNull(row?.goal_score)
  };
}

function buildCompanySeries({ turns, categories, companies, companyStats, ledgerRows, eventIndex }) {
  const snapshots = indexByTurn(companyStats, (row) => row.company_id);
  const ledger = indexLedgerByCompany(ledgerRows);
  return companies.map((company) => {
    const money = buildCompanyMoneySeries(ledger.get(Number(company.id)), turns);
    return {
      id: Number(company.id),
      name: company.name,
      status: company.status,
      series: turns.map((turn, index) => {
        const orders = readEvent(eventIndex, turn.turnNumber, `c${company.id}`, 'order');
        return {
          turnNumber: turn.turnNumber,
          ...money[index],
          orderUnits: orders.quantity,
          orderValue: orders.value,
          deliveredUnits: readEvent(eventIndex, turn.turnNumber, `c${company.id}`, 'delivery').quantity,
          cancelledUnits: readEvent(eventIndex, turn.turnNumber, `c${company.id}`, 'cancel').quantity,
          marketShare: share(
            rollingEvent(eventIndex, turn.turnNumber, `c${company.id}`, 'order').value,
            rollingEvent(eventIndex, turn.turnNumber, 'all', 'order').value
          ),
          ...buildCategoryPoints(eventIndex, turn.turnNumber, company, categories),
          ...buildSnapshotPoint(snapshots.get(`${turn.turnNumber}|${company.id}`))
        };
      })
    };
  });
}

export { buildCompanySeries };
