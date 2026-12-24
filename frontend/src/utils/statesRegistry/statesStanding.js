import { TREATY_KINDS, formatRelation } from '../diplomacyUi.js';
import { buildRelationRows } from '../relationsUi.js';

// Odnos i status druge države prema mojoj (REQ-SW-1442), iz istog zapisa kao ekran Odnosi. Redoslijed statusa je i
// redoslijed sortiranja: prvo ono na šta igrač treba da reaguje.
const STATUS_ORDER = ['war', 'allied', 'treaty', 'none', 'own-confederation', 'mine'];

function resolveStatus(row) {
  if (row.atWar || row.atWarThroughConfederation) return { key: 'war', label: 'U ratu', tone: 'red' };
  if (row.isAlly) return { key: 'allied', label: 'Saveznik', tone: 'green' };
  if (row.confederationLabel) return { key: 'own-confederation', label: row.confederationLabel, tone: 'neutral' };
  if (row.treaties.length) return { key: 'treaty', label: [...new Set(row.treaties.map((entry) => TREATY_KINDS[entry.kind]?.label ?? entry.kind))].join(', '), tone: 'blue' };
  return { key: 'none', label: 'Bez sporazuma', tone: null };
}

function buildStandings(record, viewerId) {
  if (!record || !viewerId) return new Map();
  return new Map(buildRelationRows(Number(viewerId), record).map((row) => [String(row.stateId), {
    value: row.value, text: formatRelation(row.value).replace('-', '−'), level: row.levelLabel, tone: row.tone, status: resolveStatus(row)
  }]));
}

const statusRank = (status) => STATUS_ORDER.indexOf(status.key);

export { buildStandings, statusRank };
