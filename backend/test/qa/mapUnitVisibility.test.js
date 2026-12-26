import assert from 'node:assert/strict';
import test from 'node:test';
import { cellCenterX, cellCenterY, createHexGrid } from '../../../frontend/src/utils/mapEngine.js';
import { pickMapTarget } from '../../../frontend/src/utils/mapRenderer/mapPick.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

const { buildRecordModel, buildRecordScene } = loadFrontendModule(
  new URL('../../../frontend/src/utils/simulationMapSceneUi.js', import.meta.url).pathname
);

test('skrivanje jedinica uklanja njihov pogodak mišem, a grad ispod njih ostaje dostupan', (context) => {
  const originalPath = globalThis.Path2D;
  globalThis.Path2D = class {
    moveTo() {}
    lineTo() {}
    closePath() {}
  };
  context.after(() => {
    if (originalPath) globalThis.Path2D = originalPath;
    else delete globalThis.Path2D;
  });

  const map = { cols: 2, rows: 2, landCells: [0, 1, 2, 3], holders: [1, 1, 1, 1], officials: [1, 1, 1, 1] };
  const states = [{ id: 1, name: 'Država', color: '#456789' }];
  const cities = [{ id: 10, name: 'Grad', stateId: 1, cell: 0, isCapital: true, population: 1000 }];
  const record = { map, states, cities, battles: [] };
  const grid = createHexGrid(map.cols, map.rows);
  const x = cellCenterX(grid, 0);
  const y = cellCenterY(grid, 0);
  const units = [{ id: 23, x, y, level: 2, symbolSpec: { number: '23' } }];
  const model = buildRecordModel(record);
  const input = { record, model, units };
  const shown = buildRecordScene(input);
  const hidden = buildRecordScene({ ...input, showUnits: false });
  const shownAgain = buildRecordScene({ ...input, showUnits: true });
  const view = {
    camera: { cx: x, cy: y, scale: 10 },
    viewport: { width: 200, height: 200 },
    layerRatio: 2,
    level: { minUnitLevel: 0 },
    showCities: true
  };
  assert.equal(pickMapTarget({ ...view, scene: shown }, 100, 100).kind, 'unit');
  assert.equal(pickMapTarget({ ...view, scene: hidden }, 100, 100).kind, 'city');
  assert.equal(pickMapTarget({ ...view, scene: shownAgain }, 100, 100).unitId, 23);
  assert.deepEqual(hidden.cities, shown.cities);
  assert.deepEqual(hidden.ownerByCell, shown.ownerByCell);
  assert.equal(units.length, 1);
});

test('dugme Jedinice prikazuje uključeno i isključeno stanje u vojnoj grupi kraj Detalja', () => {
  const MapToolbar = loadFrontendModule(new URL('../../../frontend/src/components/map/MapToolbar.jsx', import.meta.url).pathname).default;
  for (const areUnitsVisible of [true, false]) {
    const html = renderInRouter(React.createElement(MapToolbar, {
      record: { map: { landCells: [0], cellKm2: 100 } },
      view: { mode: 'states', areDetailsVisible: true, areUnitsVisible },
      cityCount: 0
    }));
    assert.match(html, new RegExp(`>Detalji</button></div><div[^>]*data-ui-variant="stab"[^>]*><button[^>]*aria-pressed="${areUnitsVisible}"[^>]*>Jedinice</button>`));
  }
});
