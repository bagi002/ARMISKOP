#!/usr/bin/env node
// Pravi ugrađenu mapu izmišljenog, ručno nacrtanog kontinenta oko Srebrnog mora (REQ-SW-628).
// Pokretanje: node backend/scripts/maps/buildFantasyMapPreset.js  -> src/presets/maps/srebrno-more.json
// Geografija je u fantasy/srebrnoMoreGeography.js, države i scenario u fantasy/srebrnoMoreRealms.js.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAP_CELL_KM2, MAP_GENERATOR_VERSION, createDefaultDecorSettings } from '../../../shared/map/index.js';
import { COASTLINE, INNER_SEAS, LAKES, RIVERS, TERRITORY_CORES } from './fantasy/srebrnoMoreGeography.js';
import { REALMS, SCENARIO, WORLD } from './fantasy/srebrnoMoreRealms.js';
import { withPresetNationalities } from './presetNationalities.js';
import { drawRiver, placeCityCell, rasterizeHandDrawn } from './fantasy/handDrawnRaster.js';

const PRESET_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src/presets/maps');

function placeCities(canvas, cellsByKey, used, territory) {
  const owned = cellsByKey.get(territory.key) ?? new Set();
  if (owned.size === 0) throw new Error(`Teritorija ${territory.name} nema nijednu celiju.`);
  const cities = [];
  const cityCells = [];
  territory.cities.forEach(([name, x, y]) => {
    const cell = placeCityCell(canvas, owned, used, [x, y]);
    if (cell === null) return;
    used.add(cell);
    cities.push(name);
    cityCells.push(cell);
  });
  return { name: territory.name, startingBudgetEur: territory.startingBudgetEur, territoryKm2: owned.size * MAP_CELL_KM2, color: territory.color, cities, cityCells };
}

function buildStates(canvas, landCells, holders) {
  const cellsByKey = new Map();
  landCells.forEach((cell, index) => {
    if (!cellsByKey.has(holders[index])) cellsByKey.set(holders[index], new Set());
    cellsByKey.get(holders[index]).add(cell);
  });
  const used = new Set();
  return REALMS.map((realm, index) => {
    if (realm.type !== 'confederation') return { key: realm.key, type: 'standard', ...placeCities(canvas, cellsByKey, used, realm) };
    return {
      key: `s${index}`, name: realm.name, type: 'confederation', startingBudgetEur: realm.startingBudgetEur, territoryKm2: 0, color: realm.color,
      memberStates: realm.members.map((member) => ({ ...placeCities(canvas, cellsByKey, used, member), contributionPercent: member.contributionPercent }))
    };
  });
}

function buildDecor(canvas, landCells) {
  const land = new Set(landCells);
  const decor = createDefaultDecorSettings(null);
  decor.params = { ...decor.params, riverDensity: 0, lakeShare: 0, forestShare: WORLD.forestShare };
  decor.edits.rivers.added = RIVERS.map((river, index) => ({ id: `r${index + 1}`, name: river.name, points: drawRiver(canvas, land, river.points) }))
    .filter((river) => river.points.length >= 3);
  decor.edits.lakes.added = LAKES.map((lake, index) => {
    const [x, y] = canvas.toMap([lake.x, lake.y]);
    return { id: `j${index + 1}`, x, y, size: lake.size };
  });
  return decor;
}

function formatPreset(template) {
  const head = JSON.stringify({ ...template, decor: undefined, geography: undefined }, null, 2).replace(/\n}$/, '');
  const { cols, rows, landCells, holders } = template.geography;
  return `${head},\n  "decor": ${JSON.stringify(template.decor)},\n  "geography": {\n    "cols": ${cols},\n    "rows": ${rows},\n`
    + `    "landCells": ${JSON.stringify(landCells)},\n    "holders": ${JSON.stringify(holders)}\n  }\n}\n`;
}

function main() {
  const { canvas, landCells, holders } = rasterizeHandDrawn({ ...WORLD.grid, coastline: COASTLINE, seas: INNER_SEAS, cores: TERRITORY_CORES });
  const states = buildStates(canvas, landCells, holders);
  const template = {
    id: WORLD.id, name: WORLD.name, description: WORLD.description, suggestedStartYear: WORLD.suggestedStartYear,
    recommendedPlayers: { min: 1, max: 8 }, generatorVersion: MAP_GENERATOR_VERSION, seed: WORLD.seed,
    states, scenario: withPresetNationalities(SCENARIO, WORLD.id), decor: buildDecor(canvas, landCells),
    geography: { cols: WORLD.grid.cols, rows: WORLD.grid.rows, landCells, holders }
  };
  const file = path.join(PRESET_DIR, `${template.id}.json`);
  fs.writeFileSync(file, formatPreset(template));
  const territories = states.flatMap((state) => (state.memberStates ? state.memberStates : [state]));
  console.log(JSON.stringify({
    file, cells: landCells.length, km2: landCells.length * MAP_CELL_KM2, rivers: template.decor.edits.rivers.added.map((river) => `${river.name}: ${river.points.length}`),
    territories: territories.map((territory) => `${territory.name}: ${territory.territoryKm2} km², ${territory.cities.length} gradova`)
  }, null, 2));
}

main();
