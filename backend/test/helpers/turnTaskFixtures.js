// Primjer spiska "Za ovaj potez" za testove prikaza (REQ-SW-1401).
import { buildTaskRows } from '../../../frontend/src/utils/headquartersDecisionUi.js';
import { buildTaskGroups } from '../../../frontend/src/utils/headquartersTasksUi.js';

const JUG = { id: 5, name: 'Jugoslavija' };
const SRB = { id: 6, name: 'Srbija' };
const war = (id, name, state, extra = {}) => ({ id, name, participants: [{ stateId: state.id, stateName: state.name, status: 'active' }, { stateId: 9, stateName: 'Bugarska', status: 'active' }], ...extra });
const task = (key, source, urgency, title, state, target, extra = {}) => ({
  key, source, urgency, title, detail: '', deadlineTurn: null, stateId: state?.id ?? null, stateName: state?.name ?? null, count: 1, target, ...extra
});
const TASKS = [
  task('decision:12', 'decision', 'now', 'Kredit', SRB, { type: 'decision', id: 12 }, { deadlineTurn: 8 }),
  task('decision:11', 'decision', 'waiting', 'Novi ministar', JUG, { type: 'decision', id: 11 }, { deadlineTurn: 9 }),
  task('offer:offer-3', 'offer', 'waiting', 'Trgovinski sporazum · Mađarska', SRB, { type: 'treaty_offer', id: 3 }, { deadlineTurn: 9 }),
  task('peace:4', 'peace', 'waiting', 'Ponuda mira: Granični rat', null, { type: 'peace', id: 21 }),
  task('proposal:4', 'proposal', 'waiting', 'Transfer budžeta', null, { type: 'proposal', id: 4 }, { detail: 'predlaže Marko' }),
  task('idle_money:5', 'idle_money', 'better', 'U kasi Vojska stoji 9 EUR', JUG, { type: 'budgets', id: 5, pot: 'military' }, { severity: 9 })
];
const SUMMARY = {
  counts: { pendingDecisions: 2, proposalsAwaiting: 1, incomingOffers: 1, peaceOffers: 1 },
  tasks: { turnNumber: 8, items: TASKS, failedSources: [] },
  decisions: [{ id: 11, stateId: 5, kind: 'x', payload: {} }, { id: 12, stateId: 6, kind: 'x', payload: {} }],
  wars: [{ id: 21, name: 'Granični rat' }, { id: 22, name: 'Drugi rat' }],
  warRecords: [war(21, 'Granični rat', JUG, { activeBattleCount: 2 }), war(22, 'Drugi rat', SRB), war(23, 'Tuđi rat', { id: 8, name: 'X' })]
};
const rowsOf = (groups) => {
  const rows = buildTaskRows(groups, { simulationId: 7, turnNumber: 8, getReturn: () => null });
  return groups.map((group) => ({ ...group, items: rows.filter((row) => row.group === group.key) }));
};
const build = (summary = SUMMARY, hidden = {}) => rowsOf(buildTaskGroups({ summary, hidden, ownedIds: [5, 6] }));

export { JUG, SRB, SUMMARY, TASKS, build, rowsOf, task };
