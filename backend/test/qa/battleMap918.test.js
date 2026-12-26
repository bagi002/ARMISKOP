import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1452 (Issue #918): karta bitke prati radijus, jedinice van bitke su prigušene, a prag dolazi iz pravila.
const { CIRCLE_SHARE, resolveBattleBox } = await import('../../../frontend/src/utils/battleMapFrame.js');
const { MAP_KM_PER_UNIT, cellCenterX, cellCenterY, createHexGrid } = await import('../../../frontend/src/utils/mapEngine.js');
const { clampCamera, fitCamera, resolveStartCamera } = await import('../../../frontend/src/utils/mapRenderer/mapCamera.js');
const { findUnitEntryAt, paintUnits } = await import('../../../frontend/src/utils/mapRenderer/mapUnitPainter.js');
const { buildMapUnitNodes } = await import('../../../frontend/src/utils/mapUnitsUi.js');
const { buildContactSides } = await import('../../../frontend/src/utils/battleRoomUi.js');
const BattleFrontBand = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/battle/BattleFrontBand.jsx', import.meta.url))).default;

const VIEWPORT = { width: 960, height: 500 };
const [COLS, ROWS] = [40, 30];
const GRID = createHexGrid(COLS, ROWS);
const WORLD = { x: 0, y: 0, width: cellCenterX(GRID, COLS * ROWS - 1), height: cellCenterY(GRID, COLS * ROWS - 1) };
const cameraFor = (centerCell, radiusKm) => {
  const fit = fitCamera(WORLD, VIEWPORT);
  return clampCamera(resolveStartCamera({ box: resolveBattleBox({ cols: COLS, rows: ROWS, centerCell, radiusKm }) }, VIEWPORT, fit), WORLD, fit.scale);
};

test('krug bitke zauzima 60% visine karte, i za drugi radijus', () => {
  for (const radiusKm of [30, 45]) {
    const camera = cameraFor(COLS * 15 + 20, radiusKm);
    assert.ok(Math.abs((2 * radiusKm / MAP_KM_PER_UNIT) * camera.scale - VIEWPORT.height * CIRCLE_SHARE) < 1e-6);
  }
  assert.equal(resolveBattleBox({ cols: COLS, rows: ROWS, centerCell: 1, radiusKm: 0 }), null);
});

test('bitka uz ivicu svijeta je u sredini i cijela u kadru', () => {
  for (const cell of [0, COLS - 1, COLS * (ROWS - 1), COLS * ROWS - 1]) {
    const camera = cameraFor(cell, 30);
    const radius = (30 / MAP_KM_PER_UNIT) * camera.scale;
    assert.ok(Math.abs(cellCenterX(GRID, cell) - camera.cx) * camera.scale + radius <= VIEWPORT.width / 2);
    assert.ok(Math.abs(cellCenterY(GRID, cell) - camera.cy) * camera.scale + radius <= VIEWPORT.height / 2);
  }
});

function paintedAlphas(focusBattle) {
  const alphas = [];
  const ctx = new Proxy({ canvas: { width: 960, height: 500 }, measureText: () => ({ width: 10 }) }, {
    get: (target, key) => (key in target ? target[key] : () => {}),
    set: (target, key, value) => { target[key] = value; if (key === 'globalAlpha') alphas.push(value); return true; }
  });
  const unit = (id, cell) => ({ id, cell, name: `U${id}`, parentId: null, level: 0, unitType: 'infantry', stateId: 1, number: String(id), engagedBattleId: null, personnel: 10 });
  const units = buildMapUnitNodes({ cols: COLS, rows: ROWS }, [unit(1, COLS * 15 + 20), unit(2, COLS * 15 + 24)], [{ id: 1, color: '#aa0000' }]);
  const scene = { units, grid: GRID, holderByCell: new Map(), worldBox: WORLD };
  const view = { scene, camera: cameraFor(COLS * 15 + 20, 30), viewport: VIEWPORT, level: { minUnitLevel: 0 }, focusBattle };
  paintUnits(ctx, scene, view);
  const other = units[1];
  const x = (other.x - view.camera.cx) * view.camera.scale + VIEWPORT.width / 2;
  const y = (other.y - view.camera.cy) * view.camera.scale + VIEWPORT.height / 2;
  return { dimmed: alphas.filter((value) => value === 0.35).length, hit: findUnitEntryAt(view, x, y, 0)?.nodeId };
}

test('jedinica van bitke je prigušena i može se izabrati, a glavna mapa ostaje ista', () => {
  assert.deepEqual(paintedAlphas({ id: 9, unitIds: new Set([1]) }), { dimmed: 1, hit: 2 });
  assert.deepEqual(paintedAlphas(undefined), { dimmed: 0, hit: 2 });
});

test('naslov je „Ko je bliži porazu“, a prag dolazi iz pravila bitke', () => {
  const contact = (attack, defense) => ({ radiusKm: 30, attacker: { strength: 64, reference: 100, breakRatio: attack }, defender: { strength: 90, reference: 100, breakRatio: defense } });
  const render = (value) => renderInRouter(React.createElement(BattleFrontBand, { contactSides: buildContactSides(value), colors: { attacker: '#a00', defender: '#0a0' } }));
  const html = render(contact(0.4, 0.25));
  assert.match(html, /Ko je bliži porazu/);
  assert.match(html, /napad na 40%, odbrana na 25% početne\./);
  assert.match(render(contact(0.35, 0.35)), /Strana gubi bitku kad joj snaga padne na 35% početne\./);
  assert.doesNotMatch(html, /pasti na prag/);
});
