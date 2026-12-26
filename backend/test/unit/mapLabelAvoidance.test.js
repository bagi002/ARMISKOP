import assert from 'node:assert/strict';
import test from 'node:test';
import { buildCityLabelObstacles, resolveStateLabelPosition } from '../../../frontend/src/utils/mapLabelAvoidance.js';

const label = { x: 50, y: 50, depth: 6, cellCount: 200 };

test('state label stays in place when no city zone overlaps it', () => {
  const obstacles = buildCityLabelObstacles([{ x: 90, y: 90, pixelRadius: 5, isCapital: false, name: 'Daleko' }], 0.2);
  assert.deepEqual(resolveStateLabelPosition(label, 'Srbija', 3, obstacles), { x: 50, y: 50 });
});

test('state label moves off a capital marker and its visible city name', () => {
  const markers = [{ x: 50, y: 50, pixelRadius: 6, isCapital: true, name: 'Prestonica' }];
  const obstacles = buildCityLabelObstacles(markers, 0.2, true);
  const position = resolveStateLabelPosition(label, 'Srbija', 3, obstacles);
  assert.notDeepEqual(position, { x: 50, y: 50 });
  const halfWidth = (6 * 0.62 * 3) / 2;
  const halfHeight = (3 * 1.1) / 2;
  const nearestX = Math.min(Math.max(50, position.x - halfWidth), position.x + halfWidth);
  const nearestY = Math.min(Math.max(50, position.y - halfHeight), position.y + halfHeight);
  assert.ok(Math.hypot(nearestX - 50, nearestY - 50) >= obstacles[0].r);
  const box = obstacles[0].box;
  const overlapsCityName = position.x - halfWidth < box.right && box.left < position.x + halfWidth
    && position.y - halfHeight < box.bottom && box.top < position.y + halfHeight;
  assert.equal(overlapsCityName, false);
});

test('without obstacles the original label point is used', () => {
  assert.deepEqual(resolveStateLabelPosition(label, 'Srbija', 3, null), { x: 50, y: 50 });
});
