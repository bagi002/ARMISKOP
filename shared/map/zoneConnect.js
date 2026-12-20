import { neighborIndex } from './hexGrid.js';

// Povezanost zone odgovornosti (Issue #690): na povezanoj teritoriji zona brigade, divizije
// ili armije mora biti jedan komad. Ostrva drzave smiju dati dodatne komade.

function connectedComponents(grid, cells) {
  const set = new Set(cells.map(Number));
  const seen = new Set();
  const sizes = [];
  for (const start of set) {
    if (seen.has(start)) continue;
    let size = 0;
    const queue = [start];
    seen.add(start);
    while (queue.length) {
      const current = queue.pop();
      size += 1;
      for (let direction = 0; direction < 6; direction += 1) {
        const next = neighborIndex(grid, current, direction);
        if (next >= 0 && set.has(next) && !seen.has(next)) {
          seen.add(next);
          queue.push(next);
        }
      }
    }
    sizes.push(size);
  }
  return sizes.sort((left, right) => right - left);
}

function countZoneComponents(grid, cells) {
  return connectedComponents(grid, cells).length;
}

// Zona je teritorijalno cjelovita kada nema vise komada od same teritorije (ostrva).
function isZoneContiguous(grid, zoneCells, territoryCells = zoneCells) {
  if (!zoneCells.length) return true;
  return countZoneComponents(grid, zoneCells) <= Math.max(1, countZoneComponents(grid, territoryCells));
}

export { connectedComponents, countZoneComponents, isZoneContiguous };
