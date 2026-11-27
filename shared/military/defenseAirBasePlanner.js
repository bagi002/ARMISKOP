import { neighborIndex } from '../map/hexGrid.js';
import { distanceKm, holderOf } from './generalGeometry.js';

// Gradnja vazduhoplovnih baza (REQ-SW-408): pokrivanje granice radijusom gradova i baza.
// U miru sa onlyAtWar: granica prema najgoroj prijetnji (odnos <= -20 ili meta rata u pripremi).
const MIN_ENEMY_DISTANCE_KM = 30;
const PEACE_HOSTILE_RELATION = -20;

// Svoje celije: drzava sama, a za konfederaciju i njene clanice (world.ownStates).
function isOwn(world, stateId) {
  return stateId !== null && stateId !== undefined && (world.ownStates?.has(Number(stateId)) || Number(stateId) === world.stateId);
}

function relationTo(world, otherId) {
  if (typeof world.relationOf === 'function') return Number(world.relationOf(world.stateId, otherId) ?? 0);
  return 0;
}

// Susjedi preko kopnene granice (ukljucujuci celije clanica konfederacije).
function landNeighbors(world) {
  const found = new Set();
  for (const [cell, holder] of world.holderByCell) {
    if (!isOwn(world, holder)) continue;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(world.grid, Number(cell), direction);
      const other = next >= 0 ? holderOf(world, next) : null;
      if (other === null || world.ownStates.has(other)) continue;
      found.add(other);
    }
  }
  return found;
}

// null = sve strane granice; Set = samo te drzave (rat ili mirna prijetnja).
function resolveThreatIds(world, onlyAtWar) {
  if (!onlyAtWar) return null;
  if (world.enemies.size) return world.enemies;
  const neighbors = landNeighbors(world);
  const warTarget = world.warPlan?.targetId != null ? Number(world.warPlan.targetId) : null;
  const candidates = [...neighbors].filter((id) => relationTo(world, id) <= PEACE_HOSTILE_RELATION || id === warTarget);
  if (!candidates.length) return new Set();
  candidates.sort((left, right) => {
    if (left === warTarget) return -1;
    if (right === warTarget) return 1;
    return relationTo(world, left) - relationTo(world, right);
  });
  return new Set([candidates[0]]);
}

function resolveBorder(world, onlyAtWar) {
  const threats = resolveThreatIds(world, onlyAtWar);
  const border = [];
  const enemyCells = new Set();
  for (const [cell, holder] of world.holderByCell) {
    if (!isOwn(world, holder)) continue;
    let isBorder = false;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(world.grid, Number(cell), direction);
      const other = next >= 0 ? holderOf(world, next) : null;
      if (other === null || world.ownStates.has(other)) continue;
      const isThreat = threats === null || threats.has(other);
      if (!isThreat) continue;
      // 30 km od celija prijetnje; kad se grade na svim granicama, samo od aktivnih neprijatelja.
      if (threats !== null || world.enemies.has(other)) enemyCells.add(next);
      isBorder = true;
    }
    if (isBorder) border.push(Number(cell));
  }
  return { border, enemyCells: [...enemyCells] };
}

function coverageSources(world) {
  const cities = world.cities.filter((city) => isOwn(world, city.holderStateId)).map((city) => city.cell);
  const bases = world.airBases.filter((base) => isOwn(world, base.stateId)).map((base) => base.cell);
  return [...cities, ...bases];
}

function isCovered(world, cell, sources) {
  return sources.some((source) => distanceKm(world, source, cell) <= world.airBaseRadiusKm);
}

function pickBestCell(world, uncovered, enemyCells, blocked) {
  let best = null;
  for (const [cell, holder] of world.holderByCell) {
    const id = Number(cell);
    if (!isOwn(world, holder) || blocked.has(id)) continue;
    if (enemyCells.some((enemy) => distanceKm(world, enemy, id) < MIN_ENEMY_DISTANCE_KM)) continue;
    const covers = uncovered.filter((target) => distanceKm(world, id, target) <= world.airBaseRadiusKm);
    if (covers.length && (!best || covers.length > best.covers.length)) best = { cell: id, covers };
  }
  return best;
}

function emptyBorderNote(world, onlyAtWar) {
  if (!onlyAtWar) return 'Drzava nema kopnenu granicu.';
  if (world.enemies.size) return 'Nema granice prema neprijatelju.';
  return 'Nema neprijateljski raspolozenog susjeda (odnos <= -20 ili rat u pripremi).';
}

// Vraca { actions: [{ cell, covers, reason }], notes }.
function planAirBases(world, params) {
  const { border, enemyCells } = resolveBorder(world, params.onlyAtWar);
  if (!border.length) return { actions: [], notes: [emptyBorderNote(world, params.onlyAtWar)] };
  const sources = coverageSources(world);
  let uncovered = border.filter((cell) => !isCovered(world, cell, sources));
  const blocked = new Set([...world.cities.map((city) => city.cell), ...world.airBases.map((base) => base.cell)]);
  const actions = [];
  while (actions.length < params.maxPerTurn && uncovered.length >= params.minUncoveredCells) {
    const best = pickBestCell(world, uncovered, enemyCells, blocked);
    if (!best || best.covers.length < params.minUncoveredCells) break;
    blocked.add(best.cell);
    actions.push({ cell: best.cell, covers: best.covers.length, reason: `Baza na celiji ${best.cell}: pokriva ${best.covers.length} granicnih celija` });
    uncovered = uncovered.filter((cell) => !best.covers.includes(cell));
  }
  const notes = [`Nepokrivenih granicnih celija: ${uncovered.length} od ${border.length}.`];
  return { actions, notes };
}

export { PEACE_HOSTILE_RELATION, planAirBases, resolveThreatIds };
