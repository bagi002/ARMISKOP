import { ARMY_TABLE_COLUMNS, initialArmiesSortConfig } from './simulationArmiesUi.js';
import { sortRows } from './uiKit.js';
import { withReturnPath } from './cityReturnPath.js';

const ARMY_LIST_PARAM = 'list';
const REGISTRY_EXPLICIT_PARAMS = [ARMY_LIST_PARAM, 'army', 'q', 'sort', 'dir'];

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

function sortArmyRows(armies, sort = initialArmiesSortConfig) {
  return sortRows(armies, ARMY_TABLE_COLUMNS, sort);
}

function searchArmyRows(armies, query) {
  const text = query.trim().toLocaleLowerCase('sr-RS');
  return text ? armies.filter((army) => [army.name, army.stateName].some((value) => value?.toLocaleLowerCase('sr-RS').includes(text))) : armies;
}

function withArmyRegistryList(href) {
  const [pathname, search = ''] = String(href).split('?');
  const params = new URLSearchParams(search);
  if (!REGISTRY_EXPLICIT_PARAMS.some((key) => params.get(key))) params.set(ARMY_LIST_PARAM, '1');
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

function resolveSingleArmyId(armies, { activeStateId = null, ownsState = () => false } = {}) {
  const stateId = Number(activeStateId);
  if (!Number.isInteger(stateId) || stateId <= 0) return null;
  const mine = (armies ?? []).filter((army) => ownsState(army.stateId));
  return mine.length === 1 ? Number(mine[0].id) : null;
}

function shouldAutoOpenSingleArmy(visibleArmies, { ownsState = () => false, searchParams } = {}) {
  if (visibleArmies?.length !== 1 || !ownsState(visibleArmies[0].stateId)) return false;
  return !REGISTRY_EXPLICIT_PARAMS.some((key) => Boolean(searchParams?.get(key)));
}

function buildSingleArmyTarget(simulationId, armyId, pathname, searchParams) {
  const returnParams = new URLSearchParams(searchParams);
  returnParams.set(ARMY_LIST_PARAM, '1');
  return withReturnPath(`/simulations/${simulationId}/armies/${armyId}`, `${pathname}?${returnParams}`);
}

export {
  ARMY_LIST_PARAM,
  buildSingleArmyTarget,
  describeArmyRegisterStatus,
  filterVisibleArmies,
  resolveArmyRegisterSort,
  resolveSingleArmyId,
  searchArmyRows,
  shouldAutoOpenSingleArmy,
  sortArmyRows,
  withArmyRegistryList
};
