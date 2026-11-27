// Okrsaj gerile i vojske domacina bez rata (REQ-SW-699). Bez baze.
const GUERRILLA_AMBUSH_FACTOR = 1.5;
const GUERRILLA_LOSS_SCALE = 0.4;
const GUERRILLA_RELATION_PENALTY = -10;

// hostStrength / guerrillaStrength: zbir snage stekova. Gerila ima faktor zasjede; jednako gubi gerila.
function resolveGuerrillaClash({ hostStrength, guerrillaStrength }) {
  const host = Math.max(0, Number(hostStrength) || 0);
  const guerrilla = Math.max(0, Number(guerrillaStrength) || 0) * GUERRILLA_AMBUSH_FACTOR;
  const total = host + guerrilla;
  if (total <= 0) return { guerrillaLossRatio: 0, hostLossRatio: 0, winner: 'host' };
  return {
    guerrillaLossRatio: GUERRILLA_LOSS_SCALE * (host / total),
    hostLossRatio: GUERRILLA_LOSS_SCALE * (guerrilla / total),
    winner: guerrilla > host ? 'guerrilla' : 'host'
  };
}

function isFree(unit) {
  return !unit.engaged && !unit.retreating && Number.isInteger(unit.cell);
}

// units: [{ id, stateId, cell, guerrilla, canFight, engaged, retreating, isAir }]
// jurisdictionOf: Map(exileId -> hostId); isAtWar(a, b): u ratu vazi obicna bitka, ne okrsaj.
// Vraca [{ cell, exileStateId, hostStateId, guerrillaIds, hostIds }].
function listGuerrillaClashes({ units, jurisdictionOf, isAtWar = () => false }) {
  const byCell = new Map();
  units.filter((unit) => unit.guerrilla && isFree(unit) && !unit.isAir).forEach((unit) => {
    const hostStateId = jurisdictionOf.get(Number(unit.stateId));
    if (hostStateId === null || hostStateId === undefined || isAtWar(unit.stateId, hostStateId)) return;
    const key = `${unit.cell}:${unit.stateId}`;
    if (!byCell.has(key)) {
      byCell.set(key, { cell: unit.cell, exileStateId: Number(unit.stateId), hostStateId: Number(hostStateId), guerrillaIds: [], hostIds: [] });
    }
    byCell.get(key).guerrillaIds.push(unit.id);
  });
  const clashes = [];
  for (const clash of byCell.values()) {
    clash.hostIds = units.filter((unit) => isFree(unit) && !unit.guerrilla && unit.canFight && !unit.isAir
      && Number(unit.stateId) === clash.hostStateId && unit.cell === clash.cell).map((unit) => unit.id);
    if (clash.hostIds.length) clashes.push(clash);
  }
  return clashes.sort((left, right) => left.cell - right.cell || left.exileStateId - right.exileStateId);
}

export {
  GUERRILLA_AMBUSH_FACTOR,
  GUERRILLA_LOSS_SCALE,
  GUERRILLA_RELATION_PENALTY,
  listGuerrillaClashes,
  resolveGuerrillaClash
};
