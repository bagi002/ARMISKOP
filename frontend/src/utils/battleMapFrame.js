import { MAP_KM_PER_UNIT, cellCenterX, cellCenterY, createHexGrid } from './mapEngine.js';

// Prvi kadar karte bitke (REQ-SW-1452): krug radijusa zauzima oko 60% manje strane karte, a bitka je u sredini, pa je
// cijela u kadru i uz ivicu svijeta. Najveće uvećanje glavne mape važi i ovdje.
const CIRCLE_SHARE = 0.6;

function resolveBattleBox({ cols, rows, centerCell, radiusKm }) {
  if (!(radiusKm > 0)) return null;
  const grid = createHexGrid(cols, rows);
  const side = (2 * radiusKm) / MAP_KM_PER_UNIT / CIRCLE_SHARE;
  return { x: cellCenterX(grid, centerCell) - side / 2, y: cellCenterY(grid, centerCell) - side / 2, width: side, height: side };
}

export { CIRCLE_SHARE, resolveBattleBox };
