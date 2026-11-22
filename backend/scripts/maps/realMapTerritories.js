import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { cellAtPoint, cellCenterX, cellCenterY } from '../../../shared/map/index.js';
import { polygonsContain, preparePolygons } from './realMapRaster.js';

// Teritorije stvarne mape (REQ-SW-640). Konfederacija sa iso[] crta se po svojoj drzavnoj granici, pa se unutar nje
// dijeli na clanice: dva izvora razlicite preciznosti tako ne prave rupe ni preklapanja.
// borderFixes cuvaju mjesta uza od celije (koridori, izlaz na more) kao tacku ili liniju [lat, lon]:
// `to` je ime teritorije, a `sea: true` pravi more (zaliv).
const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const FIX_STEP = 0.25;

function countryPolygons(countries, codes) {
  const features = countries.features.filter((feature) => codes.includes(feature.properties.ADM0_A3) || codes.includes(feature.properties.ISO_A3));
  if (features.length === 0) throw new Error(`Drzava ${codes.join('/')} nije pronadjena u Natural Earth podacima.`);
  return features.flatMap((feature) => preparePolygons(feature.geometry));
}

function resolveGeojsonPath(configDir, relative) {
  const candidates = [path.resolve(configDir, relative), path.resolve(SCRIPT_DIR, 'data', relative), path.resolve(SCRIPT_DIR, relative)];
  const hit = candidates.find((file) => fs.existsSync(file));
  if (!hit) throw new Error(`GeoJSON nije pronadjen: ${relative}`);
  return hit;
}

function localPolygons(configDir, entry) {
  const collection = JSON.parse(fs.readFileSync(resolveGeojsonPath(configDir, entry.geojson), 'utf8'));
  const matches = (feature) => Object.entries(entry.match ?? {}).every(([key, value]) => feature.properties?.[key] === value);
  const features = (collection.features ?? []).filter(matches);
  if (features.length === 0) throw new Error(`U ${entry.geojson} nema poligona za ${JSON.stringify(entry.match)}.`);
  return features.flatMap((feature) => preparePolygons(feature.geometry));
}

function resolveTerritories(config, countries, configDir) {
  const polygonsOf = (entry) => {
    if (entry.geojson) return localPolygons(configDir, entry);
    if (entry.iso?.length) return countryPolygons(countries, entry.iso);
    throw new Error(`Teritorija ${entry.name} nema iso[] ni geojson.`);
  };
  const territories = [];
  const splits = [];
  const keysByName = new Map();
  config.states.forEach((state, index) => {
    const key = `s${index}`;
    if (state.type !== 'confederation') {
      keysByName.set(state.name, key);
      territories.push({ key, polygons: polygonsOf(state) });
      return;
    }
    const members = (state.memberStates ?? []).map((member, memberIndex) => {
      keysByName.set(member.name, `${key}m${memberIndex}`);
      return { key: `${key}m${memberIndex}`, polygons: polygonsOf(member) };
    });
    if (state.iso?.length) {
      territories.push({ key, polygons: countryPolygons(countries, state.iso) });
      splits.push({ key, members });
    } else territories.push(...members);
  });
  return { territories, splits, keysByName };
}

// Tacka izmedju dva izvora (u drzavi, van oba poligona) pripada clanici cija je granica najbliza.
function memberAt(members, lon, lat) {
  const inside = members.find((member) => polygonsContain(member.polygons, lon, lat));
  if (inside) return inside.key;
  const shrink = Math.cos((lat * Math.PI) / 180);
  let best = null;
  let bestDistance = Infinity;
  members.forEach((member) => member.polygons.forEach(({ rings }) => rings[0].forEach(([x, y]) => {
    const distance = Math.hypot((x - lon) * shrink, y - lat);
    if (distance < bestDistance) { bestDistance = distance; best = member.key; }
  })));
  return best;
}

function fixCells(grid, projection, line) {
  const points = line.map(([lat, lon]) => projection.toMap(lon, lat));
  const cells = new Set();
  points.forEach((point, index) => {
    const previous = points[index - 1] ?? point;
    const steps = Math.max(1, Math.ceil(Math.hypot(point.x - previous.x, point.y - previous.y) / FIX_STEP));
    for (let step = 0; step <= steps; step += 1) {
      const share = step / steps;
      cells.add(cellAtPoint(grid, previous.x + (point.x - previous.x) * share, previous.y + (point.y - previous.y) * share));
    }
  });
  return cells;
}

function createBorderRefiner({ projection, splits, keysByName, fixes = [] }) {
  return (grid, owner) => {
    splits.forEach(({ key, members }) => owner.forEach((value, cell) => {
      if (value !== key) return;
      const { lon, lat } = projection.toGeo(cellCenterX(grid, cell), cellCenterY(grid, cell));
      owner.set(cell, memberAt(members, lon, lat));
    }));
    fixes.forEach((fix) => {
      const key = keysByName.get(fix.to);
      if (fix.sea) {
        fixCells(grid, projection, fix.line).forEach((cell) => owner.delete(cell));
        return;
      }
      if (!key) throw new Error(`Ispravka granice "${fix.why}": nema teritorije ${fix.to}.`);
      fixCells(grid, projection, fix.line).forEach((cell) => owner.set(cell, key));
    });
  };
}

export { createBorderRefiner, resolveTerritories };
