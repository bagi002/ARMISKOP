import { normalizeDecorSettings } from './mapEngine.js';
import { buildRivers } from '../../../shared/map/riverNetwork.js';
import { buildTerrainField } from '../../../shared/map/terrainField.js';

// Širi samo slobodnu osu kadra. Odabrana teritorija ostaje cijela uz više okolnog prostora na širokom ekranu.
function fitHeadquartersMap(bounds, aspect) {
  if (!(aspect > 0)) return bounds;
  const width = Math.max(bounds.width, bounds.height * aspect);
  const height = width / aspect;
  return {
    x: bounds.x - (width - bounds.width) / 2,
    y: bounds.y - (height - bounds.height) / 2,
    width,
    height
  };
}

function waterPaths(map) {
  const settings = normalizeDecorSettings(map.decor);
  const { rivers, lakes } = buildRivers(buildTerrainField(map, settings.seed ?? map.seed), settings);
  const toPath = ({ points }) => points.length ? `M${points.map(([x, y]) => `${x.toFixed(2)},${y.toFixed(2)}`).join('L')}` : '';
  return {
    rivers: rivers.map(toPath).join(''),
    lakes: lakes.map((lake) => `${toPath(lake)}Z`).join('')
  };
}

function inside(box, point, pad = 0) {
  return point.x >= box.x + pad && point.x <= box.x + box.width - pad
    && point.y >= box.y + pad && point.y <= box.y + box.height - pad;
}

function layoutHeadquartersCities(cities, frame, units) {
  const candidates = cities.filter((city) => inside(frame, city, 5 * units))
    .sort((a, b) => Number(b.isCapital) - Number(a.isCapital)
      || Number(b.isMine) - Number(a.isMine) || b.population - a.population);
  const markers = [];
  for (const city of candidates) {
    const minGap = (city.isCapital ? 9 : 7) * units;
    if (markers.some((mark) => Math.abs(city.x - mark.x) < minGap && Math.abs(city.y - mark.y) < minGap)) continue;
    markers.push(city);
  }

  const labels = [];
  for (const city of markers.filter((mark) => mark.isMine)) {
    if (labels.length === 4) break;
    const label = city.name.length > 26 ? `${city.name.slice(0, 25)}…` : city.name;
    const width = label.length * 7.6 * units;
    const labelX = city.x + (city.isCapital ? 10 : 7) * units;
    const end = labelX + width > frame.x + frame.width - 5 * units;
    const x = end ? city.x - (city.isCapital ? 10 : 7) * units : labelX;
    const left = end ? x - width : x;
    const right = left + width;
    if (left < frame.x + 5 * units || right > frame.x + frame.width - 5 * units) continue;
    if (labels.some((other) => Math.abs(city.y - other.y) < 17 * units && left <= other.right && right >= other.left)) continue;
    labels.push({ id: city.id, x, y: city.y, label, left, right, end });
  }
  return { markers, labels };
}

export { fitHeadquartersMap, layoutHeadquartersCities, waterPaths };
