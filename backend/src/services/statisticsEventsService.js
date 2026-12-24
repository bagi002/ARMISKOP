import { all } from '../config/database.js';
import { listChronicleEventsByType } from '../repositories/simulationChronicleRepository.js';

// Veliki događaji na grafikonu Statistike (REQ-SW-1459): početak i kraj rata i nezavisnost. Izvor je samo objavljena
// Hronika, pa grafikon ne otkriva pregovore, odluke ni krize koje još nisu vijest.
const EVENT_TYPES = ['war_start', 'war_end', 'peace', 'confederation_left', 'confederation_dissolved'];

const stateId = (state) => (state?.id ? [Number(state.id)] : []);

const DESCRIPTIONS = {
  war_start: (payload) => ({ kind: 'war', title: payload.warName, warId: Number(payload.warId) }),
  war_end: (payload) => ({ kind: 'peace', title: payload.warName, warId: Number(payload.warId) }),
  // Djelimičan mir ne završava rat.
  peace: (payload) => (payload.endedWar ? { kind: 'peace', title: payload.warName, warId: Number(payload.warId) } : null),
  confederation_left: ({ state, confederation }) => ({
    kind: 'independence', title: `${state?.name} napušta konfederaciju ${confederation?.name}`, stateIds: [...stateId(state), ...stateId(confederation)]
  }),
  confederation_dissolved: ({ confederation, members }) => ({
    kind: 'independence', title: `Raspuštena konfederacija ${confederation?.name}`, stateIds: [...stateId(confederation), ...(members ?? []).flatMap(stateId)]
  })
};

async function loadWarStates(simulationId) {
  const rows = await all('SELECT DISTINCT war_id, state_id FROM simulation_war_participants WHERE simulation_id = ? AND state_id IS NOT NULL;', [simulationId]);
  const byWar = new Map();
  rows.forEach((row) => byWar.set(Number(row.war_id), [...(byWar.get(Number(row.war_id)) ?? []), Number(row.state_id)]));
  return byWar;
}

// Događaj nosi samo države koje igrač vidi (REQ-SW-1141); bez ijedne takve države se izostavlja.
async function loadStatisticsEvents(simulationId, { currentTurn, isVisible }) {
  const events = await listChronicleEventsByType(simulationId, EVENT_TYPES);
  if (events.length === 0) return [];
  const warStates = await loadWarStates(simulationId);
  return events.flatMap((event) => {
    const description = event.turnNumber < currentTurn ? DESCRIPTIONS[event.type](event.payload) : null;
    if (!description) return [];
    const stateIds = [...new Set(description.stateIds ?? warStates.get(description.warId) ?? [])].filter(isVisible);
    return stateIds.length ? [{ key: event.key, turnNumber: event.turnNumber, kind: description.kind, title: description.title, stateIds }] : [];
  });
}

export { loadStatisticsEvents };
