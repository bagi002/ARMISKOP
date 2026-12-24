import { cellAtPoint } from '../mapEngine.js';
import { AIR_BASE_ICON_PX } from './mapAirBasePainter.js';
import { screenToWorld, worldToScreen } from './mapCamera.js';
import { findUnitEntryAt } from './mapUnitPainter.js';
import { layerAlpha } from './mapZoomLevels.js';

// Pogodak misa (REQ-SW-341, REQ-SW-351, REQ-SW-357): oznaka jedinice (ista podloga kao crtanje),
// ikona bitke, vazduhoplovna baza, grad, pa celija i njen drzalac.
// byCell: dok se bira cilj naredbe svaka ćelija je zaseban pogodak, pa trajanje puta prati pokazivač (REQ-SW-1436).
// preferCity: za Garnizon/Bazu klik na oznaku u gradu racuna se kao klik na grad (REQ-SW-351).
const BATTLE_HIT_PX = 17;
const CITY_HIT_PADDING_PX = 4;
const UNIT_HIT_PAD_PX = 4;

function hitCity(view, distanceTo) {
  if (!view.showCities) return null;
  const cityAlpha = layerAlpha('cities', view.layerRatio);
  return view.scene.cities.find((entry) => (entry.isCapital || cityAlpha > 0.3)
    && distanceTo(entry.x, entry.y) <= entry.pixelRadius * (entry.isCapital ? 1.6 : 1) + CITY_HIT_PADDING_PX) ?? null;
}

function pickMapTarget(view, screenX, screenY, options = {}) {
  const { scene, camera, viewport } = view;
  if (!scene || !camera) return null;
  const preferCity = options.preferCity === true;
  const distanceTo = (x, y) => {
    const point = worldToScreen(camera, viewport, x, y);
    return Math.hypot(point.x - screenX, point.y - screenY);
  };

  const city = hitCity(view, distanceTo);
  const unitEntry = findUnitEntryAt(view, screenX, screenY, UNIT_HIT_PAD_PX);

  // Pri izboru grada za garnizon/bazu: grad ima prednost nad oznakom koja sjedi na njemu.
  if (preferCity && city) return { kind: 'city', key: `city-${city.id}`, city };
  const world = screenToWorld(camera, viewport, screenX, screenY);
  const cell = cellAtPoint(scene.grid, world.x, world.y);
  const owner = cell < 0 ? undefined : scene.ownerByCell.get(cell);
  // Oznaka formacije nema svoju celiju, pa pogodak nosi i celiju kopna ispod misa (REQ-SW-948).
  if (unitEntry) {
    return {
      kind: 'unit', key: `unit-${unitEntry.key}`, unitId: unitEntry.nodeId,
      memberIds: unitEntry.memberIds, unit: unitEntry.unit,
      groundCell: owner === undefined || owner === null ? null : cell
    };
  }

  const battle = scene.battles.find((entry) => distanceTo(entry.x, entry.y) <= BATTLE_HIT_PX);
  if (battle) return { kind: 'battle', key: `battle-${battle.id}`, battle };

  const airBase = (scene.airBases ?? []).find((entry) => distanceTo(entry.x, entry.y) <= AIR_BASE_ICON_PX + CITY_HIT_PADDING_PX);
  if (airBase) return { kind: 'airBase', key: `airBase-${airBase.id}`, airBase, cell: airBase.cell };

  if (city) return { kind: 'city', key: `city-${city.id}`, city };

  if (owner === undefined || owner === null) return null;
  const state = scene.states.find((entry) => entry.key === owner);
  if (!state) return null;
  return { kind: 'state', key: options.byCell ? `state-${owner}-${cell}` : `state-${owner}`, stateKey: owner, name: state.name, cell };
}

export { pickMapTarget };
