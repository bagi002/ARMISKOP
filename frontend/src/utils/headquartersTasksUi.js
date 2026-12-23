import { BETTER_LIMIT, TASK_GROUPS, countWaitingTasks, isTaskHidden } from '../../../shared/turnTasks/turnTaskPolicy.js';
import { describeDecisionConsequence } from './pendingDecisionUi.js';

// "Za ovaj potez" (REQ-SW-1401): server daje jedan spisak stavki (command-summary.tasks), a prikaz ga samo grupise po
// hitnosti. Spiskovi odluka i ratova dodaju posljedicu i drzave; kad ne stignu, stavka i njeno dugme ostaju.
// Najvise redova u prvom prikazu starog Sredista: na 1366x768 ostaje vidljiv i put na hroniku.
const ROW_BUDGET = 7;
const WARS_GROUP = 'wars';

const number = (value) => Number(value) || 0;

function findDecision(decisions, item) {
  const record = item.target.type === 'decision' ? (decisions ?? []).find((entry) => number(entry.id) === number(item.target.id)) : null;
  return record ? describeDecisionConsequence(record) : undefined;
}

function taskItems(summary) {
  const mail = new Map((summary.incomingMail ?? []).map((offer) => [`offer:${offer.id}`, offer]));
  return (summary.tasks?.items ?? []).map((item) => ({
    ...item, count: item.count ?? 1, states: item.stateId ? [{ id: number(item.stateId), name: item.stateName ?? `Država ${item.stateId}` }] : [],
    offer: mail.get(item.key), consequence: findDecision(summary.decisions, item)
  }));
}

// Moje drzave koje jos ucestvuju u ratu.
function myParticipants(war, ownedIds) {
  return (war?.participants ?? [])
    .filter((entry) => entry.status === 'active' && ownedIds.includes(number(entry.stateId)))
    .map((entry) => ({ id: number(entry.stateId), name: entry.stateName }));
}

// Rat traje i bez moje radnje: ostaje kao obavjestenje i ne broji se u ono sto ceka.
function warItems(summary, ownedIds) {
  const recordById = new Map((summary.warRecords ?? []).map((record) => [number(record.id), record]));
  return (summary.wars ?? []).map((war) => {
    const record = recordById.get(number(war.id));
    const battles = number(record?.activeBattleCount);
    return {
      key: `war:${war.id}`, source: 'war', info: true, count: 1, title: war.name, detail: battles ? `bitaka u toku: ${battles}` : '',
      deadlineTurn: null, states: myParticipants(record, ownedIds), target: { type: 'war', id: war.id }
    };
  });
}

// hidden: sakriveni savjeti { [key]: { turn, severity } }; vide se najvise tri savjeta.
function buildTaskGroups({ summary, ownedIds = [], hidden = {} }) {
  if (!summary) return [];
  const items = taskItems(summary);
  const turnNumber = number(summary.tasks?.turnNumber);
  const groups = TASK_GROUPS.map(({ key, label }) => {
    const own = items.filter((item) => item.urgency === key);
    if (key !== 'better') return { key, label, items: own, count: countWaitingTasks(own) };
    const shown = own.filter((item) => !isTaskHidden(item, hidden[item.key], turnNumber)).slice(0, BETTER_LIMIT);
    return { key, label, items: shown, count: shown.length };
  });
  const wars = warItems(summary, ownedIds);
  return [...groups, { key: WARS_GROUP, label: 'Aktivni ratovi', items: wars, count: wars.length }].filter((group) => group.items.length);
}

function countHiddenTasks(summary, hidden) {
  return (summary?.tasks?.items ?? []).filter((item) => isTaskHidden(item, hidden[item.key], number(summary.tasks.turnNumber))).length;
}

// Broj u naslovu Sredista i na Depesama: ista funkcija nad istim spiskom.
function countAwaiting(groups) {
  return countWaitingTasks(groups.filter((group) => group.key !== WARS_GROUP).flatMap((group) => group.items));
}

// "Nista ne ceka" smije da stoji samo kad su prve dvije grupe prazne i kad je svaki izvor ucitan.
function isNothingWaiting(summary, groups) {
  return Boolean(summary) && !summary.tasks?.failedSources?.length && !groups.some((group) => group.key === 'now' || group.key === 'waiting');
}

const REGISTERS = [
  { key: 'decisions', label: 'Odluke na čekanju', count: 'pendingDecisions', action: { type: 'dispatch' } },
  { key: 'proposals', label: 'Predlozi za moj pristanak', count: 'proposalsAwaiting', action: { type: 'inbox' } },
  { key: 'offers', label: 'Diplomatske ponude', count: 'incomingOffers', action: { type: 'inbound-mail' } },
  { key: 'procurement', label: 'Ponude u Nabavci', count: 'procurementNegotiations', path: 'market?tab=negotiations' },
  { key: 'peace', label: 'Ponude mira', count: 'peaceOffers', path: 'wars?tab=peace' },
  { key: 'wars', label: 'Aktivni ratovi', count: 'wars', path: 'wars' }
];

// Zajednicki prikazi po vrsti (posta, predlozi, registri ratova) ostaju dostupni i uz spisak po hitnosti.
function buildTaskRegisters(summary, simulationId) {
  const counts = { ...summary?.counts, wars: summary?.wars?.length };
  return REGISTERS.map(({ path, ...entry }) => ({
    ...entry, count: number(counts[entry.count]), to: path ? `/simulations/${simulationId}/${path}` : undefined
  })).filter((entry) => entry.count > 0);
}

// Prvi red svake moje drzave ide ispred njenih ostalih redova, da kraci spisak ne sakrije cijelu drzavu.
function spreadByState(items) {
  const seen = new Set();
  const first = [];
  const rest = [];
  for (const item of items) {
    const key = item.states[0]?.id ?? null;
    (key === null || seen.has(key) ? rest : first).push(item);
    if (key !== null) seen.add(key);
  }
  return [...first, ...rest];
}

// Koliko redova dobija svaka grupa: najmanje jedan, a ostatak prostora redom. Skrivene drzave se navode po imenu.
function limitTaskRows(groups, budget = ROW_BUDGET) {
  const limits = groups.map((group) => Math.min(group.items.length, 1));
  let left = budget - limits.reduce((sum, value) => sum + value, 0);
  for (let grew = true; left > 0 && grew;) {
    grew = false;
    groups.forEach((group, index) => {
      if (left <= 0 || limits[index] >= group.items.length) return;
      limits[index] += 1;
      left -= 1;
      grew = true;
    });
  }
  return groups.map((group, index) => {
    const ordered = spreadByState(group.items);
    const names = ordered.slice(limits[index]).flatMap((item) => item.states.map((state) => state.name));
    return {
      ...group,
      items: ordered.slice(0, limits[index]),
      hiddenCount: group.items.length - limits[index],
      hiddenStates: [...new Set(names)]
    };
  });
}

// Moje drzave uz naslov: izabrana je naslov, ostale su linkovi sa brojem odluka i ponuda koje ih cekaju.
function buildOtherStates({ ownedStates, activeState, groups, states, simulationId }) {
  const waiting = new Map();
  for (const group of groups.filter((entry) => entry.key === 'now' || entry.key === 'waiting')) {
    for (const item of group.items.filter((entry) => !entry.info)) for (const state of item.states) waiting.set(state.id, (waiting.get(state.id) ?? 0) + item.count);
  }
  const colors = new Map((states ?? []).map((state) => [number(state.id), state.color ?? null]));
  return (ownedStates ?? []).filter((state) => number(state.id) !== number(activeState?.id)).map((state) => ({
    id: number(state.id), name: state.name, color: colors.get(number(state.id)) ?? null,
    waiting: waiting.get(number(state.id)) ?? 0, to: `/simulations/${simulationId}/states/${state.id}`
  }));
}

export { buildOtherStates, buildTaskGroups, buildTaskRegisters, countAwaiting, countHiddenTasks, isNothingWaiting, limitTaskRows };
