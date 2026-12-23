import { readDirectoryOrder } from './atlasDirectoryUi';
import { COMPANY_STATUS_LABELS } from './companyUi';
import { SIGNAL_LABELS, categoryLabel, formatMoney, formatPercent, formatSignedPercent } from './procurementUi';
import { sortRows } from './uiKit';

// Registar kompanija na Komandnom stolu (REQ-SW-1389): iste vrijednosti kao kartice i rang lista postojećeg prikaza.
const COMPANY_DEFAULT_ORDER = Object.freeze({ key: 'revenue4', direction: 'desc' });
const COMPANY_SORT_COLUMNS = Object.freeze([
  { key: 'name', sortable: true },
  { key: 'specialty', sortable: true, sortValue: (row) => categoryLabel(row.primaryCategory) },
  { key: 'capacity', sortable: true, sortValue: (row) => row.capacityPoints ?? 0 },
  { key: 'cash', sortable: true, sortValue: (row) => row.cash },
  { key: 'revenue4', sortable: true, sortValue: (row) => row.finance.revenue4 },
  { key: 'profit4', sortable: true, sortValue: (row) => row.finance.operatingProfit4 },
  { key: 'goalScore', sortable: true, sortValue: (row) => row.goalScore ?? 0 }
]);

function matchesCompany(company, { query = '', status = '' }) {
  return (!status || company.status === status)
    && company.name.toLocaleLowerCase('sr').includes(query.trim().toLocaleLowerCase('sr'));
}

function readCompanyFilters(params) {
  return { query: params.get('q') ?? '', status: params.get('status') ?? '', order: readDirectoryOrder(params, COMPANY_SORT_COLUMNS, COMPANY_DEFAULT_ORDER) };
}

function selectCompanies(companies, filters) {
  return sortRows(companies.filter((company) => matchesCompany(company, filters)), COMPANY_SORT_COLUMNS, filters.order);
}

function buildStatusFilters(companies) {
  const count = (status) => companies.filter((company) => company.status === status).length;
  return [{ key: '', label: 'Sve', count: companies.length },
    ...Object.entries(COMPANY_STATUS_LABELS).map(([key, label]) => ({ key, label, count: count(key) }))];
}

function buildIndustryFacts(companies) {
  const total = (read) => companies.reduce((sum, company) => sum + Number(read(company) || 0), 0);
  const profit = total((company) => company.finance.operatingProfit4);
  const watched = companies.filter(({ status }) => status === 'caution' || status === 'crisis').length;
  return [
    { label: 'Kompanije', value: String(companies.length) },
    { label: 'Ukupan novac', value: formatMoney(total((company) => company.cash)) },
    { label: 'Prihod · 4 poteza', value: formatMoney(total((company) => company.finance.revenue4)) },
    { label: 'Dobit · 4 poteza', value: formatMoney(profit), tone: profit < 0 ? 'bad' : undefined },
    { label: 'Za praćenje', value: String(watched), tone: watched ? 'warn' : undefined }
  ];
}

function buildIndustrySignals({ timeline, signals = {}, policy }) {
  return [
    { label: 'Potez', value: `${timeline.turn} (${String(timeline.month).padStart(2, '0')}/${timeline.year})${timeline.isAnnualReview ? ' · godišnja revizija planova' : ''}` },
    { label: SIGNAL_LABELS.war, value: `${formatPercent(signals.war, 0)} država u ratu` },
    { label: SIGNAL_LABELS.budget, value: formatSignedPercent(signals.budget) },
    { label: 'Učenje agenata', value: policy?.learningEnabled ? 'uključeno' : 'isključeno' }
  ];
}

// Tehnologija i udjeli su jači prvi; prazne kategorije se ne prikazuju.
function describeCategories(values, format) {
  return Object.entries(values ?? {}).filter(([, value]) => value > 0).sort((left, right) => right[1] - left[1])
    .map(([category, value]) => `${categoryLabel(category)} ${format(value)}`).join(' · ');
}

export { buildIndustryFacts, buildIndustrySignals, buildStatusFilters, describeCategories, matchesCompany, readCompanyFilters, selectCompanies };
