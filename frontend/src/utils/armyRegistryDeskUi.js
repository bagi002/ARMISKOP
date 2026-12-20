import { ARMY_TABLE_COLUMNS, initialArmiesSortConfig } from './simulationArmiesUi.js';

function filterVisibleArmies(armies, states, { usesSeats, ownsState }) {
  if (!usesSeats) return armies;
  const exiles = new Set(states.filter(({ isExile }) => isExile).map(({ id }) => Number(id)));
  return armies.filter(({ stateId }) => !exiles.has(Number(stateId)) || ownsState(Number(stateId)));
}

function describeArmyRegisterStatus(army, state) {
  if (state?.isExile) return 'U egzilu';
  if (Number(army.activeSoldiers) > 0) return 'Aktivni sastav';
  if (Number(army.formationSoldiers) > 0) return 'Rezervni sastav';
  return 'Bez vojnika u sastavu';
}

function resolveArmyRegisterSort(params) {
  const key = params.get('sort');
  if (!ARMY_TABLE_COLUMNS.some((column) => column.sortable && column.key === key)) return initialArmiesSortConfig;
  return { key, direction: params.get('dir') === 'desc' ? 'desc' : 'asc' };
}

function searchArmyRows(armies, query) {
  const text = query.trim().toLocaleLowerCase('sr-RS');
  return text ? armies.filter((army) => [army.name, army.stateName].some((value) => value?.toLocaleLowerCase('sr-RS').includes(text))) : armies;
}

export { describeArmyRegisterStatus, filterVisibleArmies, resolveArmyRegisterSort, searchArmyRows };
