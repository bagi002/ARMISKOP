import { describeDesire } from './memberStanceUi.js';

// Registar članica konfederacije (REQ-SW-1477): redovi, filteri i sortiranje. Čiste funkcije.
const DEFAULT_SORT = 'demand';
const SORTS = Object.freeze({
  demand: (a, b) => a.deadline - b.deadline,
  name: (a, b) => a.name.localeCompare(b.name, 'sr-Latn'),
  desire: (a, b) => b.desire - a.desire,
  relation: (a, b) => a.relation - b.relation,
  contribution: (a, b) => (b.contribution ?? -1) - (a.contribution ?? -1)
});
const FILTERS = Object.freeze([
  { key: 'all', label: 'Sve', match: () => true },
  { key: 'waiting', label: 'Traže odgovor', match: (row) => row.demands > 0 },
  { key: 'separatist', label: 'Separatističke', match: (row) => row.stance.tone === 'red' },
  { key: 'loyal', label: 'Lojalne', match: (row) => row.stance.tone === 'green' }
]);

function buildMemberRows(members, { pending = new Map(), turnNumber, colors = new Map() } = {}) {
  return members.map((member) => {
    const id = String(member.stateId);
    const demands = pending.get(id) ?? [];
    const deadline = demands[0]?.expiresTurn ?? Infinity;
    const desire = Number(member.independenceDesire) || 0;
    return {
      stateId: id, name: member.name, color: colors.get(id) ?? null,
      relation: Math.round(Number(member.relationToConfederation) || 0),
      desire, stance: describeDesire(desire),
      contribution: member.rights?.contributionPercent ?? null,
      demands: demands.length, deadline,
      demandText: demands.length ? (deadline <= turnNumber ? 'ovaj potez' : `do poteza ${deadline}`) : '',
      isDue: demands.length > 0 && deadline <= turnNumber
    };
  });
}

// Red čiji zahtjev prvi ističe je uvijek prvi pri podrazumijevanom sortiranju; kad je isto, odlučuje ime.
function selectMemberRows(rows, { filter = 'all', sort = DEFAULT_SORT } = {}) {
  const match = FILTERS.find((entry) => entry.key === filter)?.match ?? FILTERS[0].match;
  const compare = SORTS[sort] ?? SORTS[DEFAULT_SORT];
  return rows.filter(match).sort((a, b) => compare(a, b) || SORTS.name(a, b));
}

// Filter bez članica se ne nudi, osim kad je izabran. Zahtjeve vidi samo igrač koji vodi konfederaciju.
function buildMemberFilters(rows, activeKey, { canAct = false } = {}) {
  return FILTERS.filter(({ key }) => canAct || key !== 'waiting')
    .map(({ key, label, match }) => ({ key, label, count: rows.filter(match).length }))
    .filter(({ key, count }) => key === 'all' || key === 'waiting' || key === activeKey || count > 0);
}

export { DEFAULT_SORT, SORTS, buildMemberFilters, buildMemberRows, selectMemberRows };
