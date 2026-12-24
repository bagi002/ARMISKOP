import { matchesHubTab } from './warHubUi.js';
import { resolveCurrentMonthName } from './simulationDate.js';

// Uloga strane umjesto „Strana A/B“ (REQ-SW-1392): strana A je uvijek ona koja je objavila rat.
const WAR_SIDE_ROLES = Object.freeze({ A: 'Objavili rat', B: 'Napadnuti' });

function createEmptyWarDraft() {
  return {
    name: '',
    sideAName: 'Strana A',
    sideBName: 'Strana B',
    sideAParticipantIds: [],
    sideBParticipantIds: []
  };
}

function validateWarDraft(draft) {
  if (!draft.name.trim()) {
    return 'Naziv rata je obavezan.';
  }
  if (draft.name.trim().length > 120) {
    return 'Naziv rata može imati najviše 120 karaktera.';
  }
  if (!draft.sideAName.trim() || !draft.sideBName.trim()) {
    return 'Nazivi obje strane su obavezni.';
  }
  if (draft.sideAName.trim().localeCompare(draft.sideBName.trim(), 'sr', { sensitivity: 'base' }) === 0) {
    return 'Suprotstavljene strane moraju imati različite nazive.';
  }
  if (draft.sideAParticipantIds.length === 0 || draft.sideBParticipantIds.length === 0) {
    return 'Svaka strana mora imati najmanje jednog učesnika.';
  }

  const sideAIds = new Set(draft.sideAParticipantIds.map(Number));
  if (draft.sideBParticipantIds.some((stateId) => sideAIds.has(Number(stateId)))) {
    return 'Isti učesnik ne može biti na obje strane rata.';
  }

  return '';
}

function compareWars(left, right, sortKey) {
  if (sortKey === 'name') {
    return left.name.localeCompare(right.name, 'sr');
  }
  if (sortKey === 'duration') {
    return left.durationMonths - right.durationMonths;
  }
  if (sortKey === 'participants') {
    return left.participantCount - right.participantCount;
  }
  if (sortKey === 'losses') {
    return left.totalLostQuantity - right.totalLostQuantity;
  }
  if (sortKey === 'battles') {
    return left.battleCount - right.battleCount;
  }

  return left.startTurnNumber - right.startTurnNumber || left.id - right.id;
}

function matchesWarSearch(war, normalizedSearch) {
  if (!normalizedSearch) {
    return true;
  }

  return [war.name, war.sideAName, war.sideBName, ...war.participants.map((entry) => entry.stateName)]
    .join(' ')
    .toLocaleLowerCase('sr')
    .includes(normalizedSearch);
}

function filterAndSortWars(wars, { activeTab, searchTerm, sortKey, sortDirection }) {
  const normalizedSearch = searchTerm.trim().toLocaleLowerCase('sr');
  const direction = sortDirection === 'asc' ? 1 : -1;

  return wars
    .filter((war) => matchesHubTab(war, activeTab))
    .filter((war) => matchesWarSearch(war, normalizedSearch))
    .sort((left, right) => compareWars(left, right, sortKey) * direction);
}

function formatWarDuration(durationMonthsValue) {
  const durationMonths = Math.max(0, Number(durationMonthsValue) || 0);
  const years = Math.floor(durationMonths / 12);
  const months = durationMonths % 12;

  if (years === 0) {
    return `${months} mes.`;
  }
  if (months === 0) {
    return `${years} god.`;
  }

  return `${years} god. i ${months} mes.`;
}

function formatWarDate(year, month) {
  if (!year) {
    return 'Nije zabilježeno';
  }

  return `${resolveCurrentMonthName(month)} ${year}.`;
}

function formatWarDateAfterMonths(yearValue, monthValue, durationMonthsValue) {
  const year = Number(yearValue);
  const month = Number(monthValue);
  const durationMonths = Math.max(0, Number(durationMonthsValue) || 0);

  if (!year || month < 1 || month > 12) {
    return 'Nije zabilježeno';
  }

  const absoluteMonth = year * 12 + (month - 1) + durationMonths;
  return formatWarDate(Math.floor(absoluteMonth / 12), (absoluteMonth % 12) + 1);
}

function formatTerritory(value) {
  const amount = Number(value) || 0;
  const sign = amount > 0 ? '+' : '';

  return `${sign}${amount.toLocaleString('sr-RS')} km²`;
}

function formatPoints(value) {
  return Math.round(Number(value) || 0).toLocaleString('sr-RS');
}

function resolveWarStatusLabel(status) {
  return status === 'active' ? 'Aktivan' : 'Završen';
}

export {
  WAR_SIDE_ROLES,
  createEmptyWarDraft,
  filterAndSortWars,
  formatPoints,
  formatTerritory,
  formatWarDate,
  formatWarDateAfterMonths,
  formatWarDuration,
  resolveWarStatusLabel,
  validateWarDraft
};
