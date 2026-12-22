import { resolveRelationLevel } from '../../../shared/diplomacy/index.js';
import { TREATY_KINDS } from './diplomacyUi.js';
import { summarizeKin } from './kinDossierUi.js';

// Redovi, filteri i sortiranje kartice Odnosi (REQ-SW-680). Ciste funkcije.
const LEVEL_TONES = Object.freeze({ friendly: 'green', warm: 'green', neutral: 'neutral', cold: 'gold', hostile: 'red' });
const CONFEDERATION_LABELS = Object.freeze({ parent: 'Moja konfederacija', member: 'Članica', sibling: 'Ista konfederacija' });
const EXPIRES_SOON_TURNS = 2;

const RELATION_FILTERS = Object.freeze([
  { key: 'all', label: 'Sve', match: () => true },
  { key: 'war', label: 'Rat', match: (row) => row.atWar || row.atWarThroughConfederation },
  { key: 'allies', label: 'Saveznici', match: (row) => row.isAlly },
  { key: 'treaties', label: 'Ima sporazum', match: (row) => row.treaties.length > 0 },
  { key: 'embassies', label: 'Ima ambasadu', match: (row) => Boolean(row.embassy || row.hostedEmbassy) },
  { key: 'kin', label: 'Naši sunarodnici', match: (row) => Boolean(row.kin) },
  { key: 'neighbors', label: 'Susjedi', match: (row) => row.isNeighbor },
  { key: 'hostile', label: 'Neprijateljski', match: (row) => row.level === 'hostile' || row.level === 'cold' },
  { key: 'confederation', label: 'Konfederacija', match: (row) => Boolean(row.confederationLink) },
  { key: 'awaiting', label: 'Čeka odgovor', match: (row) => row.awaitingCount > 0 }
]);

const byName = (left, right) => left.name.localeCompare(right.name);
const RELATION_SORTS = Object.freeze([
  { key: 'priority', label: 'Važno prvo', compare: (a, b) => a.priority - b.priority || Math.abs(b.value) - Math.abs(a.value) || byName(a, b) },
  { key: 'best', label: 'Najbolji odnos', compare: (a, b) => b.value - a.value || byName(a, b) },
  { key: 'worst', label: 'Najgori odnos', compare: (a, b) => a.value - b.value || byName(a, b) },
  { key: 'change', label: 'Najveća promjena', compare: (a, b) => Math.abs(b.change) - Math.abs(a.change) || byName(a, b) },
  { key: 'name', label: 'Ime', compare: byName }
]);

function involvesPair(left, right, stateId, otherId) {
  return (left === stateId && right === otherId) || (left === otherId && right === stateId);
}

// Potpun opis sporazuma u redu: vrsta, smjer prolaza i rok.
function describeTreatyBadge(treaty, stateId, turnNumber) {
  const parts = [TREATY_KINDS[treaty.kind]?.label ?? treaty.kind];
  if (treaty.kind === 'passage' && treaty.granteeStateId) {
    parts.push(Number(treaty.granteeStateId) === stateId ? 'za nas' : 'za njih');
  }
  if (treaty.noticeTurn !== null && treaty.noticeTurn !== undefined) parts.push('raskid');
  const hasEnd = treaty.endTurn !== null && treaty.endTurn !== undefined;
  if (hasEnd) parts.push(`do P${treaty.endTurn}`);
  const soon = hasEnd && treaty.endTurn - turnNumber <= EXPIRES_SOON_TURNS;
  return { id: treaty.id, text: parts.join(' · '), tone: soon ? 'gold' : treaty.kind === 'alliance' ? 'green' : 'blue' };
}

function resolvePriority(row) {
  const order = [
    row.atWar, row.atWarThroughConfederation, row.hasCasusBelli, Boolean(row.confederationLink),
    row.awaitingCount > 0, row.treaties.length > 0, Boolean(row.embassy), row.isNeighbor
  ];
  const index = order.indexOf(true);
  return index === -1 ? order.length : index;
}

function countAwaiting(otherId, stateId, { offers, unifications, awaiting }) {
  return offers.filter((offer) => offer.status === 'pending' && offer.toStateId === stateId && offer.fromStateId === otherId).length
    + unifications.filter((offer) => offer.status === 'pending' && offer.absorbedStateId === stateId && offer.hostStateId === otherId).length
    + (awaiting?.decisions ?? []).filter((decision) => decision.counterpartId === otherId).length;
}

function countSent(otherId, stateId, { offers, unifications }) {
  return offers.filter((offer) => offer.status === 'pending' && offer.fromStateId === stateId && offer.toStateId === otherId).length
    + unifications.filter((offer) => offer.status === 'pending' && offer.hostStateId === stateId && offer.absorbedStateId === otherId).length;
}

function buildRelationRows(stateId, {
  relations = [], treaties = [], offers = [], unifications = [], casusBelli = [], awaiting = null, turnNumber = 0,
  hostedEmbassies = [], kin = null
}) {
  const active = treaties.filter((treaty) => treaty.status === 'active');
  const sources = { offers, unifications, awaiting };
  return relations.map((entry) => {
    const id = entry.stateId;
    const value = Math.max(-100, Math.min(100, Number(entry.value) || 0));
    const level = resolveRelationLevel(value);
    const pairTreaties = active.filter((treaty) => involvesPair(treaty.stateAId, treaty.stateBId, stateId, id));
    const row = {
      ...entry,
      value,
      level: level.key,
      levelLabel: level.label,
      tone: LEVEL_TONES[level.key],
      change: Number(entry.forecast?.change) || 0,
      confederationLabel: CONFEDERATION_LABELS[entry.confederationLink] ?? null,
      atWar: Boolean(entry.warIds?.length),
      isWarPartner: Boolean(entry.sharedWarIds?.length),
      atWarThroughConfederation: Boolean(entry.confederationWarIds?.length),
      isAlly: pairTreaties.some((treaty) => treaty.kind === 'alliance'),
      treaties: pairTreaties,
      hostedEmbassy: hostedEmbassies.find((embassy) => Number(embassy.stateId) === id) ?? null,
      kin: summarizeKin(kin, id),
      badges: pairTreaties.map((treaty) => describeTreatyBadge(treaty, stateId, turnNumber)),
      hasCasusBelli: casusBelli.some((belli) => involvesPair(belli.holderStateId, belli.againstStateId, stateId, id)),
      awaitingCount: countAwaiting(id, stateId, sources),
      sentCount: countSent(id, stateId, sources)
    };
    return { ...row, priority: resolvePriority(row) };
  });
}

function selectRelationRows(rows, { query = '', filter = 'all', sort = 'priority' } = {}) {
  const match = (RELATION_FILTERS.find((entry) => entry.key === filter) ?? RELATION_FILTERS[0]).match;
  const { compare } = RELATION_SORTS.find((entry) => entry.key === sort) ?? RELATION_SORTS[0];
  const needle = query.trim().toLocaleLowerCase();
  // Uz sunarodnike je „važno prvo“ država u kojoj ih je najviše.
  const order = filter === 'kin' && sort === 'priority' ? (a, b) => b.kin.population - a.kin.population || compare(a, b) : compare;
  return rows.filter((row) => match(row) && row.name.toLocaleLowerCase().includes(needle)).sort(order);
}

// Prazni filteri se ne nude, osim ukljucenog i Rata (nula je tu odgovor).
function buildFilterOptions(rows, activeKey) {
  return RELATION_FILTERS
    .map((entry) => ({ key: entry.key, label: entry.label, count: rows.filter(entry.match).length }))
    .filter((entry) => entry.count > 0 || ['all', 'war', activeKey].includes(entry.key));
}

function resolveSelectedRow(visible, requestedId) {
  return visible.find((row) => row.stateId === Number(requestedId)) ?? visible[0] ?? null;
}

export { EXPIRES_SOON_TURNS, RELATION_SORTS, buildFilterOptions, buildRelationRows, involvesPair, resolveSelectedRow, selectRelationRows };
