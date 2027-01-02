import { resolveEducationScope } from './educationDirectoryUi.js';
import { matchesSearch } from './searchText.js';
import { matchesStateFilter } from './stateFilterUi.js';

// Spisak razvojnih kompanija (REQ-SW-1744): filteri u adresi, redovi po državama, pa po prihodu.
function readDevelopmentFilters(searchParams, viewer = {}) {
  return {
    query: searchParams.get('q') ?? '',
    stateId: searchParams.get('state') ?? '',
    type: searchParams.get('type') ?? '',
    entry: searchParams.get('entry') ?? '',
    mineOnly: resolveEducationScope(searchParams, 'developmentCompanies', viewer) === 'mine'
  };
}

function filterDevelopmentCompanies(companies, { query, stateIds = null, type }) {
  return companies
    .filter((company) => matchesStateFilter(stateIds, company.stateId))
    .filter((company) => !type || company.typeKey === type)
    .filter((company) => matchesSearch(query.trim().toLocaleLowerCase('sr'), company.name, company.cityName, company.stateName))
    .sort((left, right) => left.stateName.localeCompare(right.stateName, 'sr') || right.income - left.income || left.id - right.id);
}

// Zbir po državama: kompanije, popunjena i ukupna mjesta i prihod po potezu.
function summarizeDevelopmentByState(companies) {
  const byState = new Map();
  companies.forEach((company) => {
    const entry = byState.get(company.stateId)
      ?? { stateId: company.stateId, name: company.stateName, color: company.stateColor, count: 0, filled: 0, seats: 0, income: 0 };
    entry.count += 1;
    entry.filled += company.filledSeats;
    entry.seats += company.seats;
    entry.income += company.income;
    byState.set(company.stateId, entry);
  });
  return [...byState.values()].sort((left, right) => right.income - left.income || left.name.localeCompare(right.name, 'sr'));
}

export { filterDevelopmentCompanies, readDevelopmentFilters, summarizeDevelopmentByState };
