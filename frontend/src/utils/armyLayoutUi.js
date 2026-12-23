import { FAR_KM } from '../../../shared/military/thoroughRegroupPlanner.js';
import { centerOf, rangeKm } from '../../../shared/military/territorialRegroupPlanner.js';
import { distanceKm } from './armyFormationPositionsUi.js';

// Prostorni raspored formacija (REQ-SW-1375): ko kome pripada, gdje stoji i koliko je daleko, sada i poslije prijedloga.
// Boje se razlikuju od boja država na mapi; uz boju uvijek stoji i naziv. Red sa kartom nosi boju svog prostora (REQ-SW-1432).
const FORMATION_COLORS = Object.freeze(['#ffd24a', '#5fd3f3', '#a6e05a', '#c9a2ff', '#ff9bd0', '#5fe0b5', '#fff3d6', '#8fb0ff']);

const resolveFormationColor = (order) => FORMATION_COLORS[order % FORMATION_COLORS.length];

// Podređeni sa poznatim položajem; na nivou „formations“ to su brigade ispod divizija.
function listLayoutMembers(rows, levelKey = 'units') {
  const kind = levelKey === 'formations' ? 'formation' : 'unit';
  const byId = new Map(rows.map((row) => [row.id, row]));
  return rows.filter((row) => row.kind === kind && row.center && byId.get(row.parentId)?.kind === 'formation')
    .map((row) => ({ id: row.id, name: row.name, city: row.city, formationId: row.parentId, x: row.center.x, y: row.center.y }));
}

// assign: podređeni -> nova formacija; points: podređeni -> novi položaj u km.
function applyLayoutChange(members, { assign = new Map(), points = new Map() } = {}) {
  if (!assign.size && !points.size) return members;
  return members.map((member) => ({ ...member, formationId: assign.get(member.id) ?? member.formationId, ...points.get(member.id) }));
}

function buildLayout(rows, members) {
  const holders = new Set(members.map((member) => member.formationId));
  return rows.filter((row) => row.kind === 'formation' && holders.has(row.id)).map((row, order) => {
    const own = members.filter((member) => member.formationId === row.id);
    const center = centerOf(own);
    const placed = own.map((member) => ({ ...member, km: own.length > 1 ? distanceKm(member, center) : null }));
    return {
      id: row.id, name: row.name, color: row.color ?? resolveFormationColor(order), center, members: placed,
      range: own.length > 1 ? rangeKm(own) : null, far: placed.filter((member) => member.km !== null && member.km >= FAR_KM).length
    };
  });
}

// Stanje prije i poslije po formaciji. Boja ostaje ista i kada se sastav promijeni.
function compareLayouts(rows, members, change) {
  const before = buildLayout(rows, members);
  const changed = applyLayoutChange(members, change);
  const afterById = new Map(buildLayout(rows, changed).map((entry) => [entry.id, entry]));
  const after = before.map((entry) => ({ ...(afterById.get(entry.id) ?? { ...entry, members: [], center: null, range: null, far: 0 }), color: entry.color }));
  return { before, after };
}

const countFar = (layout) => layout.reduce((sum, entry) => sum + entry.far, 0);

export { FORMATION_COLORS, buildLayout, compareLayouts, countFar, listLayoutMembers, resolveFormationColor };
