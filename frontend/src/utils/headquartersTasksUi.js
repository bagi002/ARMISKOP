import { describeDecisionConsequence, isReadOnlyDecision } from './pendingDecisionUi.js';

// "Za ovaj potez" na Sredistu igraca (REQ-SW-954): grupe odluka, predloga, ponuda, mirovnih pregovora i ratova.
// Brojevi dolaze iz command-summary; spiskovi odluka, ratova i predloga dodaju naslov, drzavu i rok. Kada spisak
// nije stigao, grupa ostaje sa brojem i vodi na zajednicki prikaz, pa se nijedna stavka ne gubi.
// Najvise redova u prvom prikazu: uz pet vrsta na 1366x768 ostaje vidljiv i put na hroniku.
const ROW_BUDGET = 7;

const number = (value) => Number(value) || 0;
const byDeadline = (left, right) => (left.deadline ?? Infinity) - (right.deadline ?? Infinity);
const deadlineLabel = (turn) => (turn === null || turn === undefined ? null : `rok: potez ${turn}`);

function decisionItems(decisions) {
  return (decisions ?? []).map((decision) => ({
    id: decision.id,
    title: decision.summary || decision.kind,
    states: [{ id: number(decision.stateId), name: decision.stateName ?? `Država ${decision.stateId}` }],
    deadline: decision.expiresTurn ?? null,
    meta: deadlineLabel(decision.expiresTurn),
    consequence: describeDecisionConsequence(decision),
    readOnly: isReadOnlyDecision(decision.kind) || decision.kind === 'confederation_budget_request',
    action: { type: 'dispatch', id: decision.id }
  })).sort(byDeadline);
}

function offerItems(mail) {
  return (mail ?? []).map((offer) => ({
    id: offer.id,
    title: `${offer.title} · ${offer.fromName}`,
    states: [{ id: number(offer.toStateId), name: offer.toName }],
    deadline: offer.deadlineTurn ?? null,
    meta: deadlineLabel(offer.deadlineTurn),
    offer,
    action: { type: 'inbound-mail', id: offer.id }
  })).sort(byDeadline);
}

function proposalItems(proposals, players) {
  return (proposals ?? []).map((proposal) => {
    const proposer = (players ?? []).find((player) => player.id === proposal.proposerPlayerId)?.name;
    return { id: proposal.id, title: proposal.summary, states: [], meta: proposer ? `predlaže ${proposer}` : null, action: { type: 'inbox', id: proposal.id } };
  });
}

// Moje drzave koje jos ucestvuju u ratu.
function myParticipants(war, ownedIds) {
  return (war?.participants ?? [])
    .filter((entry) => entry.status === 'active' && ownedIds.includes(number(entry.stateId)))
    .map((entry) => ({ id: number(entry.stateId), name: entry.stateName }));
}

function warItems(wars, records, ownedIds, base) {
  const recordById = new Map((records ?? []).map((record) => [number(record.id), record]));
  return (wars ?? []).map((war) => {
    const record = recordById.get(number(war.id));
    const battles = number(record?.activeBattleCount);
    return { id: war.id, title: war.name, states: myParticipants(record, ownedIds), meta: battles ? `bitaka u toku: ${battles}` : null, to: `${base}/wars/${war.id}` };
  });
}

// Pregovori koji cekaju mene otvaraju tab "Pregovori" tog rata.
function peaceItems(records, playerId, ownedIds, base) {
  return (records ?? []).filter((war) => (war.peaceAwaitingPlayerIds ?? []).includes(Number(playerId))).map((war) => ({
    id: war.id, title: war.name, states: myParticipants(war, ownedIds), meta: 'čeka tvoj odgovor', to: `${base}/wars/${war.id}?tab=negotiations`
  }));
}

function procurementItems(negotiations, base) {
  return (negotiations ?? []).map((negotiation) => ({
    id: negotiation.id,
    title: `${negotiation.productName ?? 'Ponuda nabavke'} · ${number(negotiation.quantity)} kom (${negotiation.companyName ?? 'Kompanija'})`,
    states: [{ id: number(negotiation.stateId), name: negotiation.stateName ?? `Država ${negotiation.stateId}` }],
    deadline: negotiation.expiresTurn ?? null,
    meta: deadlineLabel(negotiation.expiresTurn),
    consequence: 'Ponuda ističe nakon roka ako ne odgovoriš.',
    to: `${base}/market?state=${number(negotiation.stateId)}&tab=negotiations&negotiation=${number(negotiation.id)}`
  })).sort(byDeadline);
}

// proposals = predlozi koji cekaju mene iz stanja partije (null dok stanje ne stigne).
function buildTaskGroups({ summary, proposals = null, players = [], ownedIds = [], playerId = null, simulationId }) {
  if (!summary) return [];
  const base = `/simulations/${simulationId}`;
  const counts = summary.counts ?? {};
  return [
    { key: 'decisions', label: 'Odluke na čekanju', count: summary.decisions?.length ?? number(counts.pendingDecisions), items: decisionItems(summary.decisions), action: { type: 'dispatch' } },
    { key: 'proposals', label: 'Predlozi za moj pristanak', count: proposals?.length ?? number(counts.proposalsAwaiting), items: proposalItems(proposals, players), action: { type: 'inbox' } },
    { key: 'offers', label: 'Diplomatske ponude', count: number(counts.incomingOffers), items: offerItems(summary.incomingMail), action: { type: 'inbound-mail' } },
    { key: 'procurement', label: 'Ponude u Nabavci', count: summary.procurementNegotiations?.length ?? number(counts.procurementNegotiations), items: procurementItems(summary.procurementNegotiations, base), to: `${base}/market?tab=negotiations` },
    { key: 'peace', label: 'Ponude mira', count: number(counts.peaceOffers), items: peaceItems(summary.warRecords, playerId, ownedIds, base), to: `${base}/wars?tab=peace` },
    { key: 'wars', label: 'Aktivni ratovi', count: summary.wars?.length ?? 0, items: warItems(summary.wars, summary.warRecords, ownedIds, base), to: `${base}/wars` }
  ].filter((group) => group.count > 0);
}

// Rat traje i bez moje radnje, pa se ne broji u ono sto ceka odgovor.
function countAwaiting(groups) {
  return groups.reduce((sum, group) => sum + (group.key === 'wars' ? 0 : group.count), 0);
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
      hiddenCount: group.items.length ? Math.max(0, group.count - limits[index]) : 0,
      hiddenStates: [...new Set(names)]
    };
  });
}

// Moje drzave uz naslov: izabrana je naslov, ostale su linkovi sa brojem odluka i ponuda koje ih cekaju.
function buildOtherStates({ ownedStates, activeState, groups, states, simulationId }) {
  const waiting = new Map();
  for (const group of groups.filter((entry) => entry.key !== 'wars')) {
    for (const item of group.items) for (const state of item.states) waiting.set(state.id, (waiting.get(state.id) ?? 0) + 1);
  }
  const colors = new Map((states ?? []).map((state) => [number(state.id), state.color ?? null]));
  return (ownedStates ?? []).filter((state) => number(state.id) !== number(activeState?.id)).map((state) => ({
    id: number(state.id), name: state.name, color: colors.get(number(state.id)) ?? null,
    waiting: waiting.get(number(state.id)) ?? 0, to: `/simulations/${simulationId}/states/${state.id}`
  }));
}

export { buildOtherStates, buildTaskGroups, countAwaiting, limitTaskRows };
