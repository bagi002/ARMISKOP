import { neighborIndex } from '../map/hexGrid.js';
import { resolveEnemyStates } from './territoryAccess.js';

// Dzepovi (REQ-SW-350): posle kretanja svaki povezani dio teritorije drzave X koji nije povezan sa
// njenim glavnim (ili najvecim) gradom, a u kojem nema njenih jedinica ni gradova, prelazi drzavi u
// ratu sa X koja drzi najduzi dio granice dzepa. Samo za drzave u ratu.
function collectComponents(grid, holderByCell, stateId) {
  const seen = new Set();
  const components = [];
  for (const [start, holder] of holderByCell) {
    if (Number(holder) !== stateId || seen.has(start)) continue;
    const component = [start];
    seen.add(start);
    for (let head = 0; head < component.length; head += 1) {
      for (let direction = 0; direction < 6; direction += 1) {
        const next = neighborIndex(grid, component[head], direction);
        if (next >= 0 && !seen.has(next) && Number(holderByCell.get(next)) === stateId) {
          seen.add(next);
          component.push(next);
        }
      }
    }
    components.push(component);
  }
  return components;
}

function longestBorderEnemy(grid, holderByCell, component, enemies) {
  const inside = new Set(component);
  const borders = new Map();
  for (const cell of component) {
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(grid, cell, direction);
      if (next < 0 || inside.has(next)) continue;
      const holder = Number(holderByCell.get(next));
      if (enemies.has(holder)) borders.set(holder, (borders.get(holder) ?? 0) + 1);
    }
  }
  return [...borders.entries()].sort((left, right) => right[1] - left[1] || left[0] - right[0])[0]?.[0] ?? null;
}

// anchorCellByState: glavni ili najveci grad; unitCellsByState i cityCellsByState: Map drzava -> Set celija.
function resolvePockets({ grid, holderByCell, relations, anchorCellByState, unitCellsByState, cityCellsByState }) {
  const changes = [];
  const states = new Set([...holderByCell.values()].map(Number));
  for (const stateId of states) {
    const enemies = resolveEnemyStates(relations, stateId);
    if (enemies.size === 0) continue;
    const components = collectComponents(grid, holderByCell, stateId);
    if (components.length < 2) continue;
    const anchor = anchorCellByState.get(stateId);
    const main = components.find((component) => component.includes(anchor))
      ?? [...components].sort((left, right) => right.length - left.length)[0];
    const units = unitCellsByState.get(stateId) ?? new Set();
    const cities = cityCellsByState.get(stateId) ?? new Set();
    for (const component of components) {
      if (component === main || component.some((cell) => units.has(cell) || cities.has(cell))) continue;
      const captor = longestBorderEnemy(grid, holderByCell, component, enemies);
      if (captor === null) continue;
      component.forEach((cell) => changes.push({ cell, from: stateId, to: captor }));
    }
  }
  return changes;
}

export { resolvePockets };
