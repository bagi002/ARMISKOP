import { matchesStateFilter, resolveStateFilterIds } from './stateFilterUi';

function matchesQuery(factory, query) {
  return !query || [factory.name, factory.cityName, factory.stateName]
    .some((value) => String(value ?? '').toLocaleLowerCase('sr').includes(query));
}

function filterFactories(factories, { states, stateFilter, query }) {
  const normalizedQuery = query.trim().toLocaleLowerCase('sr');
  const stateIds = resolveStateFilterIds(states, stateFilter);
  return factories.filter((factory) => matchesStateFilter(stateIds, factory.stateId) && matchesQuery(factory, normalizedQuery));
}

// Zbir prikazanih fabrika (REQ-SW-1388); isto računanje kao zbir cijelog svijeta sa servera.
function summarizeFactories(factories) {
  const sum = (key) => factories.reduce((total, factory) => total + Number(factory[key] ?? 0), 0);
  return {
    factoryCount: factories.length, levelTotal: sum('level'), workers: sum('workers'), capacity: sum('capacity'), profit: sum('profit'),
    xpDecay: sum('xpDecay'), decliningCount: factories.filter(({ dropsNextTurn }) => dropsNextTurn).length
  };
}

export { filterFactories, summarizeFactories };
