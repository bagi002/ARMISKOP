#!/usr/bin/env node
// Dodaje istorijske gradove u gotovu mapu (REQ-SW-710) iz cities/<id>.json:
//   existing:    { grad: [lat, lon, stanovnika] } - gradovi vec na mapi (uce projekciju, dobijaju tezinu)
//   territories: { drzava: [[grad, lat, lon, stanovnika, { nacionalnost: % }], ...] }
// Celija = najbliza slobodna celija te teritorije stvarnoj lokaciji. Sastav i broj stanovnika idu u
// nationalities/<id>.json, pa applyPresetNationalities.js prepisuje scenario mape. Ponovno pokretanje preskace
// gradove koji vec postoje.
// Pokretanje: node backend/scripts/maps/addPresetCities.js balkan-1950 && node backend/scripts/maps/applyPresetNationalities.js
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAP_CELL_KM2 } from '../../../shared/map/index.js';
import { createLearnedProjection, placeOnTerritory } from './presetCityProjection.js';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PRESET_DIR = path.resolve(SCRIPT_DIR, '../../src/presets/maps');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const MAX_OFFSET_WARNING = 2.5;

function listTerritories(preset) {
  return preset.states.flatMap((state, index) => (state.type === 'confederation'
    ? state.memberStates.map((member, memberIndex) => ({ territory: member, key: `s${index}m${memberIndex}` }))
    : [{ territory: state, key: `s${index}` }]));
}

function ownedCells(geography, key) {
  return new Set(geography.landCells.filter((_, index) => geography.holders[index] === key));
}

function assertShares(name, shares) {
  const total = Object.values(shares).reduce((sum, value) => sum + value, 0);
  if (Math.abs(total - 100) > 0.01) throw new Error(`Sastav grada "${name}" ima zbir ${total}, a mora 100.`);
}

function main() {
  const mapId = process.argv[2];
  if (!mapId) throw new Error('Navedi id mape, npr. balkan-1950.');
  const presetFile = path.join(PRESET_DIR, `${mapId}.json`);
  const nationalFile = path.join(SCRIPT_DIR, 'nationalities', `${mapId}.json`);
  const preset = readJson(presetFile);
  const national = readJson(nationalFile);
  const source = readJson(path.join(SCRIPT_DIR, 'cities', `${mapId}.json`));
  const territories = listTerritories(preset);
  const cellByName = new Map(territories.flatMap(({ territory }) => territory.cities.map((name, index) => [name, territory.cityCells[index]])));

  const known = Object.entries(source.existing).filter(([name]) => cellByName.has(name))
    .map(([name, [lat, lon]]) => ({ name, lat, lon, cell: cellByName.get(name) }));
  const projection = createLearnedProjection(preset.geography.cols, preset.geography.rows, known);
  console.log(`Projekcija naucena iz ${known.length} gradova, srednje odstupanje ${projection.residual.toFixed(2)} jedinica.`);

  const usedCells = new Set(cellByName.values());
  const populations = { ...(national.populations ?? {}) };
  Object.entries(source.existing).forEach(([name, [, , population]]) => { populations[name] = population; });
  let added = 0;
  for (const [stateName, cities] of Object.entries(source.territories)) {
    const entry = territories.find(({ territory }) => territory.name === stateName);
    if (!entry) throw new Error(`Teritorija "${stateName}" nije na mapi.`);
    const owned = ownedCells(preset.geography, entry.key);
    if (owned.size * MAP_CELL_KM2 !== entry.territory.territoryKm2) throw new Error(`Povrsina "${stateName}" ne odgovara celijama.`);
    for (const [name, lat, lon, population, shares] of cities) {
      assertShares(name, shares);
      populations[name] = population;
      national.cities[name] = shares;
      if (cellByName.has(name)) continue;
      const placed = placeOnTerritory(projection, owned, usedCells, lat, lon);
      if (placed.cell === null) throw new Error(`Teritorija "${stateName}" nema slobodnu celiju za "${name}".`);
      if (placed.offset > MAX_OFFSET_WARNING) console.warn(`Upozorenje: "${name}" je ${placed.offset.toFixed(1)} jedinica od stvarne lokacije.`);
      usedCells.add(placed.cell);
      cellByName.set(name, placed.cell);
      entry.territory.cities.push(name);
      entry.territory.cityCells.push(placed.cell);
      added += 1;
    }
  }
  national.populations = populations;
  fs.writeFileSync(presetFile, JSON.stringify(preset));
  fs.writeFileSync(nationalFile, `${JSON.stringify(national, null, 2)}\n`);
  console.log(`${mapId}: dodato ${added} gradova (ukupno ${cellByName.size}).`);
}

main();
