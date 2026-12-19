import { formatRelation, relationTone, TREATY_KINDS } from './diplomacyUi.js';
import { RELATION_LEVELS } from '../../../shared/diplomacy/index.js';
import { formatRoundedCurrency, formatRoundedNumber } from './displayNumber.js';

// Diplomatski pregled tudje drzave (REQ-SW-615): igrac u SP/MP otvara /states/:id kao pregled
// (odnosi, ugovori, snaga), ne GM dossier. Svoja drzava ostaje puna stranica (REQ-SW-613).

const LABEL_BY_LEVEL = Object.freeze(Object.fromEntries(RELATION_LEVELS.map((level) => [level.key, level.label])));
const TONE_BY_LEVEL = Object.freeze({ friendly: 'green', warm: 'green', neutral: 'neutral', cold: 'gold', hostile: 'red' });

// Tudji pregled: nije svoja drzava i nije roditeljska KF cija je igrac clanica (REQ-SW-651).
function isForeignDiplomaticView({ usesSeats, ownsState, isMemberOfConfederation, stateId }) {
  if (!usesSeats || ownsState?.(stateId)) return false;
  if (isMemberOfConfederation?.(stateId)) return false;
  return true;
}

function statePagePath(simulationId, stateId) {
  return `/simulations/${simulationId}/states/${stateId}`;
}

// Link sa liste / mape / ministarstva: svaka drzava vodi na /states/:id (svoja = dossier, tudja = diplomatski).
function resolveStateEntryPath(simulationId, stateId) {
  return statePagePath(simulationId, stateId);
}

function resolveDiplomaticEyebrow() {
  return 'Diplomatski pregled';
}

function findRelationValue(relations, leftId, rightId) {
  const left = Number(leftId);
  const right = Number(rightId);
  const row = (relations ?? []).find(
    (entry) =>
      (Number(entry.stateAId) === left && Number(entry.stateBId) === right)
      || (Number(entry.stateAId) === right && Number(entry.stateBId) === left)
  );
  return row ? Number(row.value) : 0;
}

function treatiesBetween(treaties, leftId, rightId) {
  const left = Number(leftId);
  const right = Number(rightId);
  return (treaties ?? []).filter(
    (treaty) =>
      (Number(treaty.stateAId) === left && Number(treaty.stateBId) === right)
      || (Number(treaty.stateAId) === right && Number(treaty.stateBId) === left)
  );
}

// Odnos iz ugla igraceve (fokus) drzave prema tudjoj; bez fokusa samo javni podaci.
function buildDiplomaticRelation({ focusId, focusName, targetId, relations, treaties }) {
  if (!focusId || Number(focusId) === Number(targetId)) {
    return null;
  }
  const value = findRelationValue(relations, focusId, targetId);
  const level = relationTone(value);
  return {
    focusId: Number(focusId),
    focusName: focusName ?? null,
    value,
    valueLabel: formatRelation(value),
    level,
    levelLabel: LABEL_BY_LEVEL[level] ?? level,
    tone: TONE_BY_LEVEL[level] ?? 'neutral',
    treaties: treatiesBetween(treaties, focusId, targetId).map((treaty) => ({
      id: treaty.id,
      kind: treaty.kind,
      label: TREATY_KINDS[treaty.kind]?.label ?? treaty.kind
    }))
  };
}

function buildDiplomaticStrengthTiles(state) {
  if (!state) return [];
  return [
    { key: 'points', label: 'Poeni', value: formatRoundedNumber(state.points ?? 0), hint: 'vojna snaga', tone: 'gold' },
    { key: 'soldiers', label: 'Aktivni vojnici', value: formatRoundedNumber(state.activeSoldierCount ?? 0), hint: 'na terenu', tone: 'blue' },
    { key: 'population', label: 'Stanovništvo', value: formatRoundedNumber(state.population ?? 0), hint: 'ukupno', tone: 'neutral' },
    { key: 'budget', label: 'Budžet', value: formatRoundedCurrency(state.startingBudgetEur ?? state.budget ?? 0), hint: 'riznica', tone: 'green' },
    { key: 'territory', label: 'Teritorija', value: `${Number(state.territoryKm2 ?? 0).toLocaleString('sr-RS')} km²`, hint: 'površina', tone: 'neutral' }
  ];
}

function resolveViewerFocusState(ownedStates) {
  const first = ownedStates?.[0] ?? null;
  return first ? { id: Number(first.id), name: first.name } : null;
}

export {
  buildDiplomaticRelation,
  buildDiplomaticStrengthTiles,
  isForeignDiplomaticView,
  resolveDiplomaticEyebrow,
  resolveStateEntryPath,
  resolveViewerFocusState,
  statePagePath
};
