import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { FakeElement } from '../helpers/frontendFakeDom.js';
import { loadFrontendModule } from '../helpers/frontendDomHarness.js';

// REQ-SW-1378 (Issue #881): renderer pušta prelaz, ne gradi teritoriju u svakom kadru i prekida ga na pomjeranje mape.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const { createCanvasMapRenderer } = load('utils/mapRenderer/canvasMapRenderer.js');
const { buildReplayScenes } = load('utils/turnReplayScene.js');
const { buildReplayChanges } = load('utils/turnReplayUi.js');

const landCells = Array.from({ length: 36 }, (_, cell) => cell);
const states = [{ id: 1, name: 'Alfa', color: '#446688' }, { id: 2, name: 'Beta', color: '#886644' }];
const unit = (id, cell) => ({ id, armyId: 1, parentId: null, stateId: 1, type: 'unit', name: `${id}.`, level: 1, number: String(id), unitType: 'infantry',
  dominantTypes: [], personnel: 100, fill: 1, cell, zone: 'field', order: null, engagedBattleId: null });
const record = ({ border, cell, battles = [] }) => ({
  map: { seed: 'proba', cols: 6, rows: 6, cellKm2: 100, landCells, holders: landCells.map((c) => (c < border ? 1 : 2)), officials: landCells.map((c) => (c < 18 ? 1 : 2)) },
  states, cities: [], battles, units: [unit(1, cell)]
});

function setup(t) {
  const original = { Path2D: globalThis.Path2D, raf: globalThis.requestAnimationFrame, caf: globalThis.cancelAnimationFrame, getContext: FakeElement.prototype.getContext, DOMMatrix: globalThis.DOMMatrix };
  const counts = { canvases: 0, unitDraws: [] };
  let frames = [];
  globalThis.Path2D = class { moveTo() {} lineTo() {} closePath() {} arc() {} quadraticCurveTo() {} };
  globalThis.DOMMatrix = class { rotate() { return this; } scale() { return this; } };
  globalThis.requestAnimationFrame = (callback) => frames.push(callback);
  globalThis.cancelAnimationFrame = () => { frames = []; };
  const context = () => new Proxy({}, { get: (target, key) => {
    if (key in target) return target[key];
    if (key === 'measureText') return () => ({ width: 10 });
    if (key === 'createPattern') return () => ({});
    return () => {};
  } });
  FakeElement.prototype.getContext = function getContext() { counts.canvases += this.ctx ? 0 : 1; this.ctx ??= context(); return this.ctx; };
  t.after(() => {
    Object.assign(globalThis, { Path2D: original.Path2D, requestAnimationFrame: original.raf, cancelAnimationFrame: original.caf, DOMMatrix: original.DOMMatrix });
    FakeElement.prototype.getContext = original.getContext;
  });
  const tick = (now) => { const due = frames; frames = []; due.forEach((callback) => callback(now)); return due.length; };
  return { counts, tick, hasFrame: () => frames.length > 0 };
}

function openRenderer() {
  const previous = record({ border: 18, cell: 2 });
  const next = record({ border: 24, cell: 14, battles: [{ id: 5, name: 'Nova', attackerStateId: 1, defenderStateId: 2, frontPosition: 0, targetCells: [30], backlineCells: [20] }] });
  const scenes = buildReplayScenes({ previous, next, changes: buildReplayChanges(previous, next) });
  const renderer = createCanvasMapRenderer(new FakeElement('canvas'));
  const ends = [];
  renderer.setScene(scenes.scene);
  renderer.resize(600, 400, 1);
  renderer.playTransition({ fromScene: scenes.fromScene, areas: scenes.areas, onEnd: (reason) => ends.push(reason) });
  const box = scenes.scene.worldBox;
  const camera = { cx: box.x + box.width / 2, cy: box.y + box.height / 2, scale: 20 };
  renderer.setCamera(camera);
  return { renderer, scenes, ends, camera };
}

test('prelaz traje do kraja, podloga se gradi jednom, a poslije njega se više ne crta', (t) => {
  const { counts, tick, hasFrame } = setup(t);
  const { scenes, ends } = openRenderer();
  assert.ok(scenes.areas.length === 1, 'osvojeno područje');
  let now = 1000;
  tick(now);
  tick(now += 16);
  const prepared = counts.canvases;
  while (hasFrame() && now < 12000) tick(now += 16);
  assert.deepEqual(ends, ['done']);
  assert.ok(now - 1000 < 5000);
  assert.ok(counts.canvases - prepared <= 1, `nova platna u toku prelaza: ${counts.canvases - prepared}`);
  assert.equal(hasFrame(), false, 'bez prelaza se crta samo na promjenu');
});

test('pomjeranje mape odmah prekida prelaz, a promjena veličine prozora ne', (t) => {
  const { tick, hasFrame } = setup(t);
  const { renderer, ends, camera } = openRenderer();
  tick(0);
  tick(16);
  renderer.resize(1200, 800, 1);
  renderer.setCamera({ ...camera, scale: camera.scale * 2 });
  tick(32);
  assert.deepEqual(ends, []);
  renderer.setCamera({ ...camera, cx: camera.cx + 1, scale: camera.scale * 2 });
  assert.deepEqual(ends, ['interrupted']);
  tick(48);
  assert.equal(hasFrame(), false);
});

test('gašenje prelaza crta konačno stanje i ne javlja kraj', (t) => {
  const { tick, hasFrame } = setup(t);
  const { renderer, ends } = openRenderer();
  tick(0);
  renderer.stopTransition();
  tick(16);
  assert.deepEqual([ends, hasFrame()], [[], false]);
});
