import { neighborIndex } from '../map/hexGrid.js';
import { cellDistanceKm } from './battleRules.js';

// Prinudno povlacenje (REQ-SW-356): cilj je najbliza celija svoje ili saveznicke teritorije udaljena bar
// minKm od centra bitke, do koje se ide samo preko te teritorije. Opkoljena jedinica (do ostatka svoje
// teritorije nema puta preko nje) probija se do najblize svoje celije van dzepa preko bilo kojeg kopna
// (breakout). Ako je sva teritorija u dometu, jedinica ide na najdalju dostupnu svoju celiju.
// null znaci da svoje teritorije nema.
function searchFrom(grid, startCell, canEnter, isGoal) {
  const parent = new Map([[startCell, -1]]);
  const queue = [startCell];
  const reached = [];
  for (let index = 0; index < queue.length; index += 1) {
    const cell = queue[index];
    if (isGoal(cell)) return { goal: cell, parent, reached };
    reached.push(cell);
    for (let direction = 0; direction < 6; direction += 1) {
      const next = neighborIndex(grid, cell, direction);
      if (next < 0 || parent.has(next) || !canEnter(next)) continue;
      parent.set(next, cell);
      queue.push(next);
    }
  }
  return { goal: null, parent, reached };
}

function buildPath(parent, goal) {
  const path = [];
  for (let cell = goal; cell !== -1; cell = parent.get(cell)) path.push(cell);
  return path.reverse();
}

function resolveRetreatPlan({ grid, holderByCell, friendlyStates, startCell, centerCell, minKm }) {
  const isFriendly = (cell) => friendlyStates.has(Number(holderByCell.get(cell)));
  const isSafe = (cell) => isFriendly(cell) && cellDistanceKm(grid, cell, centerCell) >= minKm;
  const friendly = searchFrom(grid, startCell, isFriendly, isSafe);
  if (friendly.goal !== null) return { cell: friendly.goal, path: buildPath(friendly.parent, friendly.goal), breakout: false };

  // Dzep: sve sto se dostize preko svoje teritorije. Svoja teritorija van dzepa znaci okruzenje.
  const pocket = new Set(friendly.reached);
  const isLand = (cell) => holderByCell.has(cell);
  const breakout = searchFrom(grid, startCell, isLand, (cell) => isFriendly(cell) && !pocket.has(cell));
  if (breakout.goal !== null) return { cell: breakout.goal, path: buildPath(breakout.parent, breakout.goal), breakout: true };

  // Sva teritorija drzave je u dometu bitke: povlacenje na najdalju svoju celiju.
  const reachable = friendly.reached.filter(isFriendly);
  if (reachable.length > 0) {
    const farthest = reachable.reduce((best, cell) => (
      cellDistanceKm(grid, cell, centerCell) > cellDistanceKm(grid, best, centerCell) ? cell : best
    ), reachable[0]);
    return { cell: farthest, path: buildPath(friendly.parent, farthest), breakout: false };
  }
  return null;
}

export { resolveRetreatPlan };
