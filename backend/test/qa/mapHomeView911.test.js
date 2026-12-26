import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { cellCenterX, cellCenterY, createHexGrid } from '../../../frontend/src/utils/mapEngine.js';
import { readMapCamera, rememberMapCamera, resolveHomeBox } from '../../../frontend/src/utils/mapHomeView.js';
import { fitCamera, resolveStartCamera, visibleWorldBox } from '../../../frontend/src/utils/mapRenderer/mapCamera.js';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1447 (Issue #911): mapa se otvara na mojoj državi, a zatim tamo gdje je ostala.
const COLS = 60;
const grid = createHexGrid(COLS, 60);
const cell = (col, row) => row * COLS + col;
const at = (id) => ({ x: cellCenterX(grid, id), y: cellCenterY(grid, id) });
const last = at(cell(59, 59));
const worldBox = { x: 0, y: 0, width: last.x, height: last.y };
const makeScene = (holders, { owners = holders, battles = [] } = {}) => ({ grid, worldBox, battles, holderByCell: new Map(holders), ownerByCell: new Map(owners) });
const STATES = [{ id: 1, confederationId: null }, { id: 2, confederationId: 9 }, { id: 9, isConfederation: true }, { id: 4 }];
const covers = (box, { x, y }) => x > box.x && x < box.x + box.width && y > box.y && y < box.y + box.height;
const viewport = { width: 1920, height: 1000 };

test('prvi kadar obuhvata cijelu državu i pojas oko nje, i kad je na dva kraja mape', () => {
  const near = [cell(10, 10), cell(20, 25)];
  const box = resolveHomeBox({ scene: makeScene([...near.map((id) => [id, '1']), [cell(50, 50), '4']]), states: STATES, ownIds: new Set([1]) });
  near.forEach((id) => assert.ok(covers(box, at(id))));
  assert.ok(box.width < worldBox.width && box.height < worldBox.height);
  const split = [cell(1, 1), cell(58, 58)];
  const wide = resolveHomeBox({ scene: makeScene(split.map((id) => [id, '1'])), states: STATES, ownIds: new Set([1]) });
  split.forEach((id) => assert.ok(covers(wide, at(id))));
  const tiny = resolveHomeBox({ scene: makeScene([[cell(30, 30), '1']]), states: STATES, ownIds: new Set([1]) });
  assert.ok(tiny.width >= worldBox.width / 3, 'mala država zadržava okolinu');
});

test('konfederacija ima teritoriju članica, a ulaze okupirana zemlja i front', () => {
  const box = resolveHomeBox({
    scene: makeScene([[cell(10, 10), '2'], [cell(12, 40), '4']], { owners: [[cell(10, 10), '2'], [cell(12, 40), '2']], battles: [{ attackerStateId: 4, defenderStateId: 2, ...at(cell(45, 12)) }, { attackerStateId: 4, defenderStateId: 1, ...at(cell(58, 58)) }] }),
    states: STATES, ownIds: new Set([9])
  });
  assert.ok(covers(box, at(cell(12, 40))), 'zemlja koju drži protivnik');
  assert.ok(covers(box, at(cell(45, 12))), 'moja bitka');
  assert.equal(covers(box, at(cell(58, 58))), false, 'tuđa bitka ne širi kadar');
  assert.equal(resolveHomeBox({ scene: makeScene([[1, '4']]), states: STATES, ownIds: new Set([1]) }), null);
});

test('okvir staje cijel u prozor, a nikad nije dalje od cijele mape', () => {
  const fit = fitCamera(worldBox, viewport);
  const box = { x: 10, y: 10, width: worldBox.width / 4, height: worldBox.height / 3 };
  const camera = resolveStartCamera({ box }, viewport, fit);
  const seen = visibleWorldBox(camera, viewport);
  assert.ok(camera.scale > fit.scale);
  assert.ok(seen.minX <= box.x + 1e-6 && seen.maxX >= box.x + box.width - 1e-6 && seen.minY <= box.y + 1e-6 && seen.maxY >= box.y + box.height - 1e-6);
  assert.deepEqual(resolveStartCamera({ box: { x: -50, y: -50, width: worldBox.width * 3, height: worldBox.height * 3 } }, viewport, fit), fit);
  assert.deepEqual(resolveStartCamera({ cx: 1, cy: 2, zoomRatio: 3 }, viewport, fit), { cx: 1, cy: 2, scale: fit.scale * 3 });
});

test('kamera se pamti po partiji i igraču, adresa ima prednost, a GM kreće od cijele mape', async () => {
  const useMapCamera = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/hooks/useMapCamera.js', import.meta.url))).default;
  const scene = makeScene([[cell(10, 10), '1']]);
  const seen = {};
  function Probe({ name, ...props }) {
    seen[name] = useMapCamera({ returned: null, playerKey: null, scene, states: STATES, ownIds: new Set([1]), ...props });
    return null;
  }
  const show = async (name, props) => { const view = await mount(React.createElement(Probe, { name, ...props })); return { value: seen[name], view }; };
  const first = await show('a', { playerKey: '7:1' });
  assert.ok(first.value.startCamera.box);
  const camera = { cx: 5, cy: 6, zoomRatio: 2 };
  first.value.saveCamera(camera);
  assert.equal(first.value.cameraRef.current, camera);
  await first.view.unmount();
  const known = await show('b', { playerKey: '7:1' });
  assert.deepEqual(known.value.startCamera, camera);
  await known.view.unmount();
  const returned = { cx: 1, cy: 1, zoomRatio: 4 };
  for (const [name, props, expected] of [['c', { playerKey: '7:1', returned }, returned], ['d', {}, null]]) {
    const { value, view } = await show(name, props);
    assert.deepEqual(value.startCamera, expected);
    await view.unmount();
  }
  assert.ok((await show('e', { playerKey: '7:2' })).value.startCamera.box, 'drugi igrač ima svoj kadar');
  assert.deepEqual([first.value.wholeMap().zoomRatio, first.value.wholeMap().isExact], [1, true]);
  rememberMapCamera('x', camera);
  assert.equal(readMapCamera('x'), camera);
});

test('„Cijela mapa“ stoji u alatima i uz zum', () => {
  const source = (name) => readFileSync(new URL(`../../../frontend/src/components/map/${name}`, import.meta.url), 'utf8');
  assert.match(source('MapDeskToolbar.jsx'), />Cijela mapa</);
  assert.match(source('MapZoomControls.jsx'), /aria-label="Cijela mapa"/);
});
