import { DEFAULT_BATTLE_RULES } from '../../../../shared/movement/battleRules.js';
import { cellCenterX, cellCenterY, createHexGrid } from '../mapEngine.js';
import { buildDecorPaths } from './mapScenePaths.js';

// Scena za MapRenderer (REQ-SW-335): geometrija drzava kao Path2D, detalji, gradovi, bitke,
// jedinice i vazduhoplovne baze (REQ-SW-357). Pravi se jednom po promjeni podataka; kamera je ne mijenja.
const BATTLE_FRONT_CELLS = 8;
const MIN_NAMED_RIVER_CELLS = 8;
let sceneCounter = 0;

function battlePosition(grid, battle) {
  const cells = (battle.targetCells?.length ? battle.targetCells : battle.backlineCells) ?? [];
  const front = cells.slice(0, BATTLE_FRONT_CELLS).map(Number);
  if (front.length === 0) return null;
  return {
    x: front.reduce((sum, cell) => sum + cellCenterX(grid, cell), 0) / front.length,
    y: front.reduce((sum, cell) => sum + cellCenterY(grid, cell), 0) / front.length
  };
}

// units: [{ id, parentId, level, x?, y?, symbolSpec }] - prazno dok jedinice nisu na mapi.
// airBases: [{ id, stateId, cell, name }]; rules: pravila bitaka simulacije (radijusi u km).
// fogPath: SVG d celija pod maglom rata (REQ-SW-616) ili null.
function buildMapScene({ map, model, decor, cityMarkers, battles = [], airBases = [], rules = null, colorOf, nameOf, units = [], fogPath = null }) {
  sceneCounter += 1;
  const grid = createHexGrid(map.cols, map.rows);
  const hatchById = new Map(model.hatchPaths.map((hatch) => [hatch.id, hatch.d]));
  return {
    id: sceneCounter,
    grid,
    worldBox: model.viewBox,
    silhouette: new Path2D(model.silhouette),
    fogPath: fogPath ? new Path2D(fogPath) : null,
    states: Object.keys(model.paths).map((key) => ({
      key,
      path: new Path2D(model.paths[key]),
      color: colorOf(key),
      name: nameOf(key),
      label: model.labels[key] ?? null
    })),
    hatches: model.hatchPairs.map((pair) => ({
      path: new Path2D(hatchById.get(pair.id) ?? ''),
      holderColor: colorOf(pair.holder),
      officialColor: colorOf(pair.official)
    })),
    cityBorders: (model.cityBorderPaths ?? []).map((d) => new Path2D(d)),
    ownerByCell: new Map(map.landCells.map((cell, local) => [Number(cell), model.owners[local]])),
    holderByCell: new Map(map.landCells.map((cell, local) => [Number(cell), (model.holderKeys ?? model.owners)[local]])),
    cities: cityMarkers,
    battles: battles.map((battle) => {
      const position = battlePosition(grid, battle);
      return position ? {
        ...battle, ...position,
        attackerColor: battle.attackerStateId === null ? null : colorOf(String(battle.attackerStateId)),
        defenderColor: battle.defenderStateId === null ? null : colorOf(String(battle.defenderStateId))
      } : null;
    }).filter(Boolean),
    airBases: airBases.map((base) => ({
      ...base,
      x: cellCenterX(grid, base.cell),
      y: cellCenterY(grid, base.cell),
      color: colorOf(String(base.stateId))
    })),
    rules: { ...DEFAULT_BATTLE_RULES, ...(rules ?? {}) },
    decorPaths: buildDecorPaths(grid, decor),
    riverLabels: decor.rivers.filter((river) => river.cellCount >= MIN_NAMED_RIVER_CELLS)
      .map((river) => ({ name: river.name, ...river.label })),
    units
  };
}

export { buildMapScene };
