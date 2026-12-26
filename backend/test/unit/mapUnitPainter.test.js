import assert from 'node:assert/strict';
import test from 'node:test';
import { findUnitEntryAt, paintUnits } from '../../../frontend/src/utils/mapRenderer/mapUnitPainter.js';

const unit = (id, x = 0) => ({ id, x, y: 0, level: 0, symbolSpec: { number: String(id) } });
const makeView = (units) => ({
  scene: { units },
  camera: { cx: 0, cy: 0, scale: 10 },
  viewport: { width: 100, height: 100 },
  level: { minUnitLevel: 0 },
  selectedUnitIds: new Set(units.map(({ id }) => id))
});

test('ponovljeni pogoci misa biraju istu najgornju jedinicu', () => {
  const view = makeView([unit(1), unit(2)]);
  for (let repeat = 0; repeat < 4; repeat += 1) {
    assert.equal(findUnitEntryAt(view, 50, 50, 0).nodeId, 2);
  }
});

test('jedinica izvan vidljivog dijela ne iscrtava se', () => {
  const view = makeView([unit(1, 100)]);
  paintUnits({}, view.scene, view);
});
