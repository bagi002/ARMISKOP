import { pickPlural } from '../naming/plural.js';

// Spisak "Za ovaj potez" (REQ-SW-1401): hitnost, redoslijed i pragovi su isti za Srediste, Depese i izvjestaj poteza.
const TASK_URGENCY = Object.freeze({ NOW: 'now', WAITING: 'waiting', BETTER: 'better' });
const TASK_GROUPS = Object.freeze([
  { key: 'now', label: 'Ističe sada' },
  { key: 'waiting', label: 'Čeka odluku' },
  { key: 'better', label: 'Može bolje' }
]);
// Redoslijed izvora unutar iste hitnosti i istog roka.
const SOURCE_ORDER = Object.freeze(['negotiation', 'decision', 'offer', 'peace', 'proposal', 'un_vote', 'government', 'shortage', 'pot_deficit', 'factory_keep',
  'investment', 'idle_money', 'unemployment', 'engineers']);

const IDLE_COST_TURNS = 5;
const IDLE_MIN_INCOME_SHARE = 0.5;
const HIGH_UNEMPLOYMENT_PERCENT = 15;
const FREE_ENGINEERS_MIN = 5;
const BETTER_LIMIT = 3;
const HIDE_TURNS = 5;
const WORSE_FACTOR = 1.25;

// lastTurn: posljednji potez u kojem se na stavku jos moze odgovoriti.
function resolveDeadlineUrgency(lastTurn, turnNumber) {
  return lastTurn !== null && lastTurn <= turnNumber ? TASK_URGENCY.NOW : TASK_URGENCY.WAITING;
}

const rankOf = (list, value) => (list.indexOf(value) < 0 ? list.length : list.indexOf(value));
const URGENCY_ORDER = TASK_GROUPS.map((group) => group.key);

function sortTasks(items) {
  return [...items].sort((left, right) => rankOf(URGENCY_ORDER, left.urgency) - rankOf(URGENCY_ORDER, right.urgency)
    || (left.deadlineTurn ?? Infinity) - (right.deadlineTurn ?? Infinity) || rankOf(SOURCE_ORDER, left.source) - rankOf(SOURCE_ORDER, right.source));
}

// Stavke sa istim groupKey i hitnoscu daju jedan red sa brojem; groupTitle je naziv vrste. Zajednicka odluka (isJoint,
// REQ-SW-1410) se rjesava jednim slanjem: spaja se i kad je dio odlozen, nosi najranji rok i broji se kao jedna.
function mergeSameTasks(items) {
  const groups = new Map();
  for (const item of items) {
    const key = !item.groupKey ? item.key : item.isJoint ? item.groupKey : `${item.groupKey}:${item.urgency}`;
    groups.set(key, [...(groups.get(key) ?? []), item]);
  }
  return [...groups].map(([key, members]) => {
    const { groupKey, groupTitle, isJoint, memberName, ...first } = isJointGroup(members) ? sortTasks(members)[0] : members[0];
    if (members.length === 1) return { ...first, count: 1 };
    const deadlines = members.map((member) => member.deadlineTurn).filter((turn) => turn !== null);
    return {
      ...first, key, title: `${groupTitle}: ${members.length}`,
      detail: isJoint ? members.map((member) => member.memberName).filter(Boolean).join(', ') : members.slice(0, 2).map((member) => member.title).join(' · '),
      deadlineTurn: deadlines.length ? Math.min(...deadlines) : null, count: isJoint ? 1 : members.length
    };
  });
}

const isJointGroup = (members) => Boolean(members[0].isJoint);

// "Moze bolje" je savjet, a obavjestenje ne trazi odgovor: ne broje se u ono sto ceka igraca.
function countWaitingTasks(items) {
  return (items ?? []).reduce((sum, item) => sum + (item.urgency === TASK_URGENCY.BETTER || item.info ? 0 : item.count ?? 1), 0);
}

// Sakriven savjet se vraca poslije pet poteza ili kad se stanje znatno pogorsa.
function isTaskHidden(item, hidden, turnNumber) {
  if (item.urgency !== TASK_URGENCY.BETTER || !hidden) return false;
  return turnNumber - hidden.turn < HIDE_TURNS && (item.severity ?? 0) <= (hidden.severity ?? 0) * WORSE_FACTOR;
}

// Kasa sa novcem koji stoji: vise od pet poteza svojih troskova i bar pola prihoda jednog poteza.
function isIdlePot({ balance, turnCost, expectedIncome }) {
  return balance > turnCost * IDLE_COST_TURNS && balance >= Math.max(1, expectedIncome * IDLE_MIN_INCOME_SHARE);
}

const formatMoney = (value) => `${(Math.round(value) || 0).toLocaleString('sr-RS')} EUR`;
const countLabel = (count, forms) => `${count.toLocaleString('sr-RS')} ${pickPlural(count, forms)}`;

export {
  BETTER_LIMIT, FREE_ENGINEERS_MIN, HIDE_TURNS, HIGH_UNEMPLOYMENT_PERCENT, TASK_GROUPS, TASK_URGENCY,
  countLabel, countWaitingTasks, formatMoney, isIdlePot, isTaskHidden, mergeSameTasks, resolveDeadlineUrgency, sortTasks
};
