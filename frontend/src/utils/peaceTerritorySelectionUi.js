import {
  findNearestLocal,
  restorationSelectionMessages,
  transferSelectionMessages,
  validateRestorationSelection,
  validateTransferSelection
} from './mapEngine.js';
import { buildOwnerGeometry } from './mapRenderGeometry.js';

function resolveClauseCarrierStateId(participants, clause, role) {
  const participantId = role === 'from' ? clause.fromParticipantId : clause.toParticipantId;
  const participant = participants.find((item) => Number(item.id) === Number(participantId));
  if (!participant) return null;
  if (participant.participantType === 'confederation') {
    return Number(role === 'from' ? clause.fromTerritorialStateId : clause.toTerritorialStateId) || null;
  }
  return Number(participant.stateId) || null;
}

function collectBrushLocals(domain, center, radius) {
  const reached = new Set([center]);
  let frontier = [center];
  for (let step = 0; step < radius; step += 1) {
    const next = [];
    frontier.forEach((local) => {
      for (let direction = 0; direction < 6; direction += 1) {
        const neighbor = domain.neighbors[local * 6 + direction];
        if (neighbor >= 0 && !reached.has(neighbor)) {
          reached.add(neighbor);
          next.push(neighbor);
        }
      }
    });
    frontier = next;
  }
  return [...reached];
}

// Cetka dodaje ili uklanja celije (locals = celije poteza, ili point + radius za jedan klik).
// Dodaju se samo dozvoljene celije: podrazumevano celije davaoca van aktivnih bitaka.
function applyBrushSelection({ context, holders, reserved = new Set(), selection, point = null, locals = null, donorStateId, radius = 0, mode, isAllowed = null }) {
  let brush = locals;
  if (!brush) {
    const center = findNearestLocal(context.domain, point.x, point.y);
    if (center < 0) return selection;
    brush = collectBrushLocals(context.domain, center, radius);
  }
  const allowed = isAllowed ?? ((local) => holders[local] === donorStateId && !reserved.has(local));
  const next = new Set(selection);
  brush.forEach((local) => {
    if (mode === 'remove') next.delete(local);
    else if (allowed(local)) next.add(local);
  });
  return [...next].sort((left, right) => left - right);
}

function describeSelectionError(context, { holders, reserved = new Set(), fromStateId, toStateId, locals }) {
  if (!context || !fromStateId || !toStateId) return 'Izaberi davaoca i primaoca teritorije.';
  const error = validateTransferSelection({ domain: context.domain, holders, fromStateId, toStateId, locals, reserved });
  return error ? transferSelectionMessages[error] : '';
}

// Obnova drzave (REQ-SW-221): celije davaoca u jednoj povezanoj celini.
function describeRestorationError(context, { holders, reserved = new Set(), fromStateId, locals }) {
  if (!context || !fromStateId) return 'Izaberi davaoca teritorije.';
  const error = validateRestorationSelection({ domain: context.domain, holders, fromStateId, locals, reserved });
  return error ? restorationSelectionMessages[error] : '';
}

// Drzave bez ijedne celije u projekciji posle sporazuma (kandidati za obnovu).
function listStatelessStates(states = [], holders = []) {
  const held = new Set(holders.map(Number));
  return states.filter((state) => !state.isConfederation && !held.has(Number(state.id)));
}

function localsToCells(context, locals) {
  return locals.map((local) => Number(context.domain.cells[local]));
}

function cellsToLocals(context, cells = []) {
  return cells.map((cell) => context.domain.localByCell.get(Number(cell))).filter((local) => local !== undefined);
}

// Slojevi preko mape: bitke koje se zatvaraju, povratak saveznicima, delovi zona koji
// se vracaju ili priznaju, prenosi odredbi i trenutni izbor.
function buildPeaceOverlayPaths(context, { projection = null, clauseLocals = [], selection = [], highlight = {} }) {
  if (!context) return {};
  const owners = new Array(context.domain.count).fill(null);
  const paint = (locals, key) => locals.forEach((local) => {
    owners[local] = key;
  });
  if (projection) {
    projection.battleGains.forEach((gain) => paint(gain.locals, 'front'));
    projection.battleGains.forEach((gain) => paint(gain.allyReturns.map((entry) => entry.local), 'ally'));
    projection.allyReturns.forEach((zone) => paint(zone.returnLocals, 'ally'));
    projection.results.forEach((zone) => {
      paint(zone.annexLocals, 'annex');
      paint(zone.returnLocals, 'return');
    });
  }
  Object.entries(highlight).forEach(([key, cells]) => paint(cellsToLocals(context, cells), key));
  paint(clauseLocals, 'transfer');
  selection.forEach((local) => {
    owners[local] = 'selected';
  });
  return buildOwnerGeometry(context.grid, context.map.landCells, owners, { smoothing: 1 }).paths;
}

export {
  applyBrushSelection,
  collectBrushLocals,
  buildPeaceOverlayPaths,
  cellsToLocals,
  describeRestorationError,
  describeSelectionError,
  listStatelessStates,
  localsToCells,
  resolveClauseCarrierStateId
};
