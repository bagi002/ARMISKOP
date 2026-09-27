const PEACE_TERRITORIAL_PRINCIPLES = ['exchange', 'uti_possidetis', 'status_quo_ante', 'manual'];
const PEACE_ZONE_DECISIONS = ['annex', 'return'];
const MAX_PEACE_TRANSFER_CELLS = 2000;

function zoneKey(holderStateId, officialStateId) {
  return `${Number(holderStateId)}>${Number(officialStateId)}`;
}

// Okupacione zone: celije sa istim parom (drzalac, zvanicna drzava) za koje
// includePair vraca true. Redosled je deterministicki (po paru drzava).
function collectOccupationZones({ holders, officials, includePair }) {
  const zones = new Map();
  holders.forEach((holder, local) => {
    const official = officials[local];
    if (holder === official || holder === null || official === null || holder === undefined || official === undefined) return;
    if (!includePair(Number(holder), Number(official))) return;
    const key = zoneKey(holder, official);
    if (!zones.has(key)) zones.set(key, { key, holderStateId: Number(holder), officialStateId: Number(official), locals: [] });
    zones.get(key).locals.push(local);
  });
  return [...zones.values()].sort((left, right) => left.holderStateId - right.holderStateId
    || left.officialStateId - right.officialStateId);
}

// Izbor celija za prenos: sve celije drzi davalac, nisu rezervisane i kroz izbor
// su povezane sa teritorijom primaoca. Vraca kod greske ili null.
function validateTransferSelection({ domain, holders, fromStateId, toStateId, locals, reserved = new Set() }) {
  if (!locals.length) return 'empty';
  if (locals.length > MAX_PEACE_TRANSFER_CELLS) return 'too_many';
  const selected = new Set(locals);
  if (selected.size !== locals.length) return 'duplicate';
  for (const local of locals) {
    if (local === undefined || local < 0 || local >= domain.count) return 'unknown_cell';
    if (holders[local] !== fromStateId) return 'not_donor';
    if (reserved.has(local)) return 'reserved';
  }

  const reached = new Set();
  const queue = locals.filter((local) => {
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor >= 0 && holders[neighbor] === toStateId) return true;
    }
    return false;
  });
  queue.forEach((local) => reached.add(local));
  for (let head = 0; head < queue.length; head += 1) {
    const local = queue[head];
    for (let direction = 0; direction < 6; direction += 1) {
      const neighbor = domain.neighbors[local * 6 + direction];
      if (neighbor >= 0 && selected.has(neighbor) && !reached.has(neighbor)) {
        reached.add(neighbor);
        queue.push(neighbor);
      }
    }
  }
  return reached.size === selected.size ? null : 'disconnected';
}

const transferSelectionMessages = {
  empty: 'Izaberi bar jednu celiju davaoca na mapi.',
  too_many: `Moze se izabrati najvise ${MAX_PEACE_TRANSFER_CELLS} celija.`,
  duplicate: 'Ista celija je izabrana vise puta.',
  unknown_cell: 'Izabrana celija ne postoji na mapi.',
  not_donor: 'Sve izabrane celije moraju biti u drzanju davaoca teritorije.',
  reserved: 'Izabrane celije ne smeju biti u podrucju aktivne bitke.',
  disconnected: 'Izabrane celije moraju biti povezane sa teritorijom primaoca (bez enklava).'
};

export {
  MAX_PEACE_TRANSFER_CELLS,
  PEACE_TERRITORIAL_PRINCIPLES,
  PEACE_ZONE_DECISIONS,
  collectOccupationZones,
  transferSelectionMessages,
  validateTransferSelection,
  zoneKey
};
