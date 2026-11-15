import { neighborIndex } from '../map/hexGrid.js';
import { distanceKm, holderOf } from './generalGeometry.js';

// Gradnja vazduhoplovnih baza (REQ-SW-408): pokrivanje granice radijusom gradova i baza.
const MIN_ENEMY_DISTANCE_KM = 30;

// Svoje celije: drzava sama, a za konfederaciju i njene clanice (world.ownStates).
function isOwn(world, stateId) {
  return stateId !== null && stateId !== undefined && (world.ownStates?.has(Number(stateId)) || Number(stateId) === world.stateId);
}

function resolveBorder(world, onlyAtWar) {
  const border = [];
  const enemyCells = new Set();
  for (const [cell, holder] of world.holderByCell) {
    if (!isOwn(world, holder)) continue;
    let isBorder = false;
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(world.grid, Number(cell), direction);
      const other = next >= 0 ? holderOf(world, next) : null;
      if (other === null || world.ownStates.has(other)) continue;
      if (world.enemies.has(other)) enemyCells.add(next);
      if (!onlyAtWar || world.enemies.has(other)) isBorder = true;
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

// Vraca { actions: [{ cell, covers, reason }], notes }.
function planAirBases(world, params) {
  const { border, enemyCells } = resolveBorder(world, params.onlyAtWar);
  if (!border.length) return { actions: [], notes: [params.onlyAtWar ? 'Nema granice prema neprijatelju.' : 'Drzava nema kopnenu granicu.'] };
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

export { planAirBases };
