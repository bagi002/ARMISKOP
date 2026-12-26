import assert from 'node:assert/strict';
import test from 'node:test';
import { canvasPoint, canvasViewport } from '../../../frontend/src/utils/mapRenderer/mapCamera.js';
import { resolveMapPickOptions } from '../../../frontend/src/utils/mapScreenUi.js';
import { createCanvasMapPointerHandlers } from '../../../frontend/src/hooks/canvasMapPointerHandlers.js';

function fixture(zoom) {
  const viewport = { width: 1000, height: 600 };
  const camera = { cx: 500, cy: 300, scale: 1 };
  const canvas = {
    clientWidth: viewport.width,
    clientHeight: viewport.height,
    getBoundingClientRect: () => ({ left: 20, top: 75, width: viewport.width * zoom, height: viewport.height * zoom })
  };
  const marker = { kind: 'unit', unitId: 31 };
  const calls = { pick: [], select: [], hover: [], pan: [], box: [], menu: [] };
  const renderer = {
    getView: () => ({ camera, viewport }),
    pick: (x, y, options) => {
      calls.pick.push(options);
      return Math.hypot(x - 340, y - 220) < 4 ? marker : null;
    }
  };
  const handlers = createCanvasMapPointerHandlers({
    refs: { canvasRef: { current: canvas }, rendererRef: { current: renderer }, cameraRef: { current: camera },
      panRef: {}, toolActiveRef: {}, boxRef: {} },
    onSelect: (target, meta) => calls.select.push({ target, meta }),
    onBoxSelect: (bounds) => calls.box.push(bounds),
    onContextMenu: (target) => calls.menu.push(target),
    applyCamera: (next) => calls.pan.push(next),
    updateHover: (target) => calls.hover.push(target),
    setBox: () => {},
    pickOptions: ({ contextMenu } = {}) => ({ preferCity: contextMenu === true })
  });
  const event = (x, y, extra = {}) => ({ clientX: 20 + x * zoom, clientY: 75 + y * zoom, button: 0,
    currentTarget: canvas, preventDefault() {}, ...extra });
  return { handlers, event, calls, marker };
}

for (const zoom of [1, 1.12]) {
  test(`odziv mape pri CSS razmjeri ${zoom}`, () => {
    const { handlers, event, calls, marker } = fixture(zoom);
    handlers.onPointerMove(event(340, 220));
    handlers.onPointerDown(event(340, 220));
    handlers.onPointerUp(event(340, 220));
    assert.equal(calls.hover[0], marker);
    assert.equal(calls.select[0].target, marker);
    assert.equal(calls.select[0].meta.additive, false);

    handlers.onPointerDown(event(340, 220, { shiftKey: true }));
    handlers.onPointerUp(event(340, 220, { shiftKey: true }));
    assert.equal(calls.select[1].target, marker);
    assert.equal(calls.select[1].meta.additive, true);

    handlers.onPointerDown(event(100, 100, { shiftKey: true }));
    handlers.onPointerMove(event(355, 233, { shiftKey: true }));
    handlers.onPointerUp(event(355, 233, { shiftKey: true }));
    assert.deepEqual(Object.values(calls.box[0]).map(Math.round), [100, 355, 100, 233]);
    assert.equal(calls.select.length, 2);

    handlers.onPointerDown(event(100, 100));
    handlers.onPointerMove(event(150, 120));
    handlers.onPointerUp(event(150, 120));
    assert.equal(Math.round(calls.pan[0].cx), 450);
    assert.equal(Math.round(calls.pan[0].cy), 280);

    handlers.onContextMenu(event(340, 220, { button: 2 }));
    assert.equal(calls.menu[0], marker);
    assert.equal(calls.pick.at(-1).preferCity, true);
  });
}

test('raster mape prati uvećanje ekrana i gustinu piksela, a pogodak ostaje u logičkim koordinatama', () => {
  const canvas = {
    clientWidth: 1000,
    clientHeight: 500,
    getBoundingClientRect: () => ({ left: 20, top: 70, width: 1120, height: 560 })
  };
  assert.deepEqual(canvasViewport(canvas, 2), { width: 1000, height: 500, dpr: 2.24 });
  assert.deepEqual(canvasViewport(canvas, 1), { width: 1000, height: 500, dpr: 1.12 });
  const { x, y } = canvasPoint(canvas, { clientX: 580, clientY: 350 });
  assert.equal(Math.round(x), 500);
  assert.equal(Math.round(y), 250);
  assert.deepEqual(canvasViewport({ ...canvas, clientWidth: 1120, clientHeight: 560 }, 2),
    { width: 1120, height: 560, dpr: 2 });
});

test('grad ima prednost samo za izbor garnizona ili baze i desni klik izabrane avijacije', () => {
  const preferCity = (type, isAirOnly, contextMenu = false) =>
    resolveMapPickOptions({ pending: type ? { type } : null, isAirOnly }, { contextMenu }).preferCity;
  assert.equal(preferCity(null, true), false);
  assert.equal(preferCity('attack', true), false);
  assert.equal(preferCity(null, true, true), true);
  assert.equal(preferCity(null, false, true), false);
  assert.equal(preferCity('garrison', false), true);
  assert.equal(preferCity('rebase', false), true);
});
