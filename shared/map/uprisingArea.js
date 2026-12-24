import { MAX_PEACE_TRANSFER_CELLS } from './peaceSettlement.js';

// Kruzna teritorija ustanka (REQ-SW-220): celija grada i do `radius` prstenova heksagona oko nje,
// sirenjem samo kroz celije koje drzi ciljna drzava i nisu blokirane (aktivne bitke, drugi gradovi),
// pa je teritorija uvek povezana. Vraca [] kada sama celija grada nije dozvoljena.
function collectUprisingLocals({ domain, holders, targetStateId, centerLocal, radius, blocked = new Set() }) {
  const allowed = (local) => local >= 0 && holders[local] === targetStateId && !blocked.has(local);
  if (!allowed(centerLocal)) return [];
  const reached = new Set([centerLocal]);
  let frontier = [centerLocal];
  for (let step = 0; step < radius; step += 1) {
    const next = [];
    frontier.forEach((local) => {
      for (let direction = 0; direction < 6; direction += 1) {
        const neighbor = domain.neighbors[local * 6 + direction];
        if (neighbor >= 0 && !reached.has(neighbor) && allowed(neighbor)) {
          reached.add(neighbor);
          next.push(neighbor);
        }
      }
    });
    frontier = next;
  }
  return [...reached].sort((left, right) => left - right);
}

// Celije obnove drzave (REQ-SW-221): sve drzi davalac, nisu rezervisane i cine jednu povezanu celinu.
function validateRestorationSelection({ domain, holders, fromStateId, locals, reserved = new Set() }) {
  if (!locals.length) return 'empty';
  if (locals.length > MAX_PEACE_TRANSFER_CELLS) return 'too_many';
  const selected = new Set(locals);
  if (selected.size !== locals.length) return 'duplicate';
  for (const local of locals) {
    if (local === undefined || local < 0 || local >= domain.count) return 'unknown_cell';
    if (holders[local] !== fromStateId) return 'not_donor';
    if (reserved.has(local)) return 'reserved';
  }
  const reached = new Set([locals[0]]);
  const queue = [locals[0]];
  for (let head = 0; head < queue.length; head += 1) {
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[queue[head] * 6 + direction];
      if (neighbor >= 0 && selected.has(neighbor) && !reached.has(neighbor)) {
        reached.add(neighbor);
        queue.push(neighbor);
      }
    }
  }
  return reached.size === selected.size ? null : 'disconnected';
}

const restorationSelectionMessages = {
  empty: 'Izaberi bar jednu ćeliju davaoca na mapi.',
  too_many: `Može se izabrati najviše ${MAX_PEACE_TRANSFER_CELLS} ćelija.`,
  duplicate: 'Ista ćelija je izabrana više puta.',
  unknown_cell: 'Izabrana ćelija ne postoji na mapi.',
  not_donor: 'Sve izabrane ćelije moraju biti u držanju davaoca teritorije.',
  reserved: 'Izabrane ćelije ne smiju biti u području aktivne bitke.',
  disconnected: 'Izabrane ćelije moraju činiti jednu povezanu cjelinu.'
};

export { collectUprisingLocals, restorationSelectionMessages, validateRestorationSelection };
