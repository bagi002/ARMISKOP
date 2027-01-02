import { resolvePowerOf } from '../../../../shared/diplomacy/index.js';
import { all } from '../../config/database.js';
import { loadConfederationMembers, loadConfederationOfMembers } from '../../repositories/confederationMembershipRepository.js';
import { listChronicleEvents } from '../../repositories/simulationChronicleRepository.js';
import { loadNeighbors } from '../premier/premierWorldService.js';
import { MOMENT_KINDS, momentConsequence, momentLink, momentTitle, resolveMomentKind, resolveMomentSides } from './turnMomentText.js';

async function loadWarSides(events) {
  const warIds = [...new Set(events.map((event) => Number(event.payload.warId)).filter(Boolean))];
  if (!warIds.length) return new Map();
  const rows = await all(
    `SELECT war_id, side, state_id FROM simulation_war_participants WHERE state_id IS NOT NULL AND war_id IN (${warIds.map(() => '?').join(', ')})
     ORDER BY participant_type = 'confederation' DESC, id;`, warIds);
  const sides = new Map(warIds.map((id) => [id, { A: [], B: [] }]));
  rows.forEach((row) => sides.get(Number(row.war_id))[row.side].push(Number(row.state_id)));
  return sides;
}

// Samo države koje događaji pominju, i one koje su u međuvremenu pripojene.
async function loadStates(simulationId, stateIds) {
  const ids = [...new Set(stateIds)];
  const rows = await all(`SELECT id, name, color, absorbed_into_state_id FROM simulation_states WHERE simulation_id = ? AND id IN (${ids.map(() => '?').join(', ')});`,
    [simulationId, ...ids]);
  return new Map(rows.map((row) => [Number(row.id), { id: Number(row.id), name: row.name, color: row.color ?? null, isAbsorbed: row.absorbed_into_state_id !== null }]));
}

// Moje države, njihove članice i konfederacija kojoj pripadaju.
async function loadOwnScope(simulationId, stateIds) {
  const members = await loadConfederationMembers(simulationId);
  const parents = await loadConfederationOfMembers(simulationId);
  return new Set(stateIds.flatMap((id) => [id, ...(members.get(id) ?? []), parents.get(id)]).filter(Boolean).map(Number));
}

// Susjed je i konfederacija čija članica graniči sa nama (REQ-SW-1520).
async function loadNeighborIds(simulationId, ownIds) {
  const neighbors = await loadNeighbors(simulationId);
  const powerOf = resolvePowerOf(await loadConfederationOfMembers(simulationId));
  return new Set([...ownIds].flatMap((id) => [...(neighbors.get(id) ?? [])].map(Number)).filter((id) => !ownIds.has(id)).flatMap((id) => [powerOf(id), id]));
}

// Pripojena država nije postala nezavisna, iako je i ona izašla iz konfederacije.
const isUnified = (event, states) => event.type === 'confederation_left' && states.get(Number(event.payload.state.id))?.isAbsorbed;

function presentMoment({ kind, event, sides, isMine }, { turnNumber, ownIds, nearIds }) {
  const ownSides = [0, 1].filter((index) => sides[index].stateIds.some((id) => ownIds.has(id)));
  const near = sides.flatMap((side) => side.states).filter((state) => nearIds.has(state.id)).map((state) => state.name);
  return {
    key: event.key, turnNumber, kind, isMine,
    title: momentTitle(kind, event, sides), consequence: momentConsequence(kind, event, sides, { ownSides, near }), link: momentLink(kind, event, sides, ownIds),
    sides: sides.map((side) => ({ name: side.name, color: side.states.find((state) => state.color)?.color ?? null, states: side.states.map((state) => state.name).filter((name) => name !== side.name) }))
  };
}

const rank = (left, right) => Number(right.isMine) - Number(left.isMine) || MOMENT_KINDS.indexOf(left.kind) - MOMENT_KINDS.indexOf(right.kind)
  || right.event.importance - left.event.importance || left.event.key.localeCompare(right.event.key);

// Veliki trenuci poteza koji se tiču igrača ili njegovog susjeda (REQ-SW-1439), najvažniji prvi. Prvi dobija cijeli ekran,
// a svi stoje i u izvještaju poteza. Mapa se čita samo kad treba provjeriti susjedstvo.
async function listTurnMoments(simulationId, turnNumber, stateIds) {
  const found = (await listChronicleEvents(simulationId, turnNumber)).map((event) => ({ event, kind: resolveMomentKind(event) })).filter(({ kind }) => kind);
  if (!found.length) return [];
  const wars = await loadWarSides(found.map(({ event }) => event));
  const known = found.map((entry) => ({ ...entry, sides: resolveMomentSides(entry.event, wars.get(Number(entry.event.payload.warId))) }));
  const states = await loadStates(simulationId, known.flatMap(({ sides }) => sides.flatMap((side) => side.stateIds)));
  const ownIds = await loadOwnScope(simulationId, stateIds);
  const candidates = known.filter(({ event }) => !isUnified(event, states)).map((entry) => ({
    ...entry, isMine: entry.sides.some((side) => side.stateIds.some((id) => ownIds.has(id))),
    sides: entry.sides.map((side) => ({ ...side, states: side.stateIds.map((id) => states.get(id)).filter(Boolean) }))
  }));
  // Mir i kraj istog rata su jedan trenutak.
  const unique = candidates.filter((entry, index) => entry.kind !== 'peace'
    || candidates.findIndex((other) => other.kind === 'peace' && other.event.payload.warId === entry.event.payload.warId) === index);
  const nearIds = unique.some((entry) => !entry.isMine) ? await loadNeighborIds(simulationId, ownIds) : new Set();
  return unique.filter((entry) => entry.isMine || entry.sides.some((side) => side.stateIds.some((id) => nearIds.has(id))))
    .sort(rank).map((entry) => presentMoment(entry, { turnNumber, ownIds, nearIds }));
}

export { listTurnMoments };
