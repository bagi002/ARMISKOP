import { resolveDirectoryReturnPath, withReturnPath } from './cityReturnPath.js';
import { describeWarPeace } from './warHubUi.js';

const WAR_SORT_OPTIONS = Object.freeze([
  { value: 'start:desc', label: 'Najnoviji početak' },
  { value: 'start:asc', label: 'Najstariji početak' },
  { value: 'name:asc', label: 'Naziv A–Z' },
  { value: 'name:desc', label: 'Naziv Z–A' },
  { value: 'duration:desc', label: 'Najduže trajanje' },
  { value: 'participants:desc', label: 'Najviše učesnika' },
  { value: 'battles:desc', label: 'Najviše bitaka' },
  { value: 'losses:desc', label: 'Najveći gubici' }
]);

function resolveWarSort(value) {
  const [sortKey, sortDirection] = (WAR_SORT_OPTIONS.find((option) => option.value === value) ?? WAR_SORT_OPTIONS[0]).value.split(':');
  return { sortKey, sortDirection };
}

function resolveWarDetailTab(value, { usesSeats, completed }) {
  if (value === 'negotiations') return usesSeats ? value : 'overview';
  if (['overview', 'battles', 'peace', 'timeline', 'reports'].includes(value)) return value;
  return completed ? 'reports' : 'overview';
}

function resolveArmyBattleReturn(params, simulationId) {
  const from = params?.get('from');
  const registry = resolveDirectoryReturnPath(params ?? new URLSearchParams(), simulationId, 'armies');
  if (registry) return { to: registry, label: 'Nazad na vojske' };
  const prefix = `/simulations/${simulationId}/armies/`;
  if (from?.startsWith(prefix) && /^[1-9]\d*(?:\?[^#]*)?$/.test(from.slice(prefix.length))) {
    return { to: from, label: 'Nazad na vojsku' };
  }
  return null;
}

function armyBattleLinks(groups, simulationId, returnTo) {
  const byId = new Map();
  for (const group of groups) {
    const { engagedBattleId: battleId, engagedWarId: warId } = group;
    if (battleId == null || warId == null || byId.has(battleId)) continue;
    byId.set(battleId, {
      id: battleId, name: group.engagedBattleName || `Bitka ${battleId}`,
      to: withReturnPath(`/simulations/${simulationId}/wars/${warId}/battles/${battleId}`, returnTo)
    });
  }
  return [...byId.values()];
}

function warRegistryDestination(war, playerId, simulationId) {
  const root = `/simulations/${simulationId}/wars/${war.id}`;
  if (describeWarPeace(war, playerId)?.awaitingMe) return { to: `${root}?tab=negotiations`, label: 'Odgovori na ponudu' };
  if (war.status === 'completed') return { to: `${root}?tab=reports`, label: 'Otvori izvještaj' };
  return { to: root, label: 'Otvori rat' };
}

export { armyBattleLinks, resolveArmyBattleReturn, resolveWarDetailTab, resolveWarSort, warRegistryDestination, WAR_SORT_OPTIONS };
