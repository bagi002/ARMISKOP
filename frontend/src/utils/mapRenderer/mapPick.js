import { cellAtPoint } from '../mapEngine.js';
import { AIR_BASE_ICON_PX } from './mapAirBasePainter.js';
import { screenToWorld, worldToScreen } from './mapCamera.js';
import { resolveUnitEntries } from './mapMarkerPainter.js';
import { layerAlpha } from './mapZoomLevels.js';

// Pogodak misa (REQ-SW-341, REQ-SW-351, REQ-SW-357): oznaka jedinice, ikona bitke, vazduhoplovna baza,
// grad, pa celija i njen drzalac.
const BATTLE_HIT_PX = 13;
const CITY_HIT_PADDING_PX = 4;
const UNIT_HIT_X_PX = 15;
const UNIT_HIT_Y_PX = 11;

function pickMapTarget(view, screenX, screenY) {
  const { scene, camera, viewport } = view;
  if (!scene || !camera) return null;
  const distanceTo = (x, y) => {
    const point = worldToScreen(camera, viewport, x, y);
    return Math.hypot(point.x - screenX, point.y - screenY);
  };

  const unitEntry = resolveUnitEntries(scene, view).reverse().find((entry) => {
    const point = worldToScreen(camera, viewport, entry.x, entry.y);
    return Math.abs(point.x - screenX) <= UNIT_HIT_X_PX && Math.abs(point.y - screenY) <= UNIT_HIT_Y_PX;
  });
  if (unitEntry) return { kind: 'unit', key: `unit-${unitEntry.key}`, unitId: unitEntry.nodeId, memberIds: unitEntry.memberIds, unit: unitEntry.unit };

  const battle = scene.battles.find((entry) => distanceTo(entry.x, entry.y) <= BATTLE_HIT_PX);
  if (battle) return { kind: 'battle', key: `battle-${battle.id}`, battle };

  const airBase = (scene.airBases ?? []).find((entry) => distanceTo(entry.x, entry.y) <= AIR_BASE_ICON_PX + CITY_HIT_PADDING_PX);
  if (airBase) return { kind: 'airBase', key: `airBase-${airBase.id}`, airBase, cell: airBase.cell };

  if (view.showCities) {
    const cityAlpha = layerAlpha('cities', view.layerRatio);
    const city = scene.cities.find((entry) => (entry.isCapital || cityAlpha > 0.3)
      && distanceTo(entry.x, entry.y) <= entry.pixelRadius * (entry.isCapital ? 1.6 : 1) + CITY_HIT_PADDING_PX);
    if (city) return { kind: 'city', key: `city-${city.id}`, city };
  }

  const world = screenToWorld(camera, viewport, screenX, screenY);
  const cell = cellAtPoint(scene.grid, world.x, world.y);
  const owner = cell < 0 ? undefined : scene.ownerByCell.get(cell);
  if (owner === undefined || owner === null) return null;
  const state = scene.states.find((entry) => entry.key === owner);
  if (!state) return null;
  return { kind: 'state', key: `state-${owner}`, stateKey: owner, name: state.name, cell };
}

export { pickMapTarget };
