#!/usr/bin/env node
// Pravi predefinisanu mapu sa stvarnom geografijom (REQ-SW-595, REQ-SW-640) iz Natural Earth podataka.
// Pokretanje: node backend/scripts/maps/buildRealMapPreset.js <config.json> <folder sa Natural Earth GeoJSON>
// Folder treba da sadrzi ne_50m_admin_0_countries, rijeke (ne_10m_rivers_lake_centerlines, ne_10m_rivers_europe ili 50m)
// i jezera (ne_10m_lakes, ne_10m_lakes_europe ili 50m) kao .geojson,
// npr. sa https://github.com/nvkelso/natural-earth-vector (folder geojson). Rezultat ide u src/presets/maps/<id>.json.
// countriesResolution bira 50m (podrazumijevano) ili 10m granice drzava.
// Konfederacije: state.type === "confederation" sa memberStates; clanica moze imati iso[] ili geojson+match
// (lokalni FeatureCollection, npr. Dayton RS/FBiH).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MAP_CELL_KM2, MAP_GENERATOR_VERSION } from '../../../shared/map/index.js';
import { withPresetNationalities } from './presetNationalities.js';
import { buildRealDecor } from './realMapDecor.js';
import { createProjection, placeCity, rasterizeTerritories } from './realMapRaster.js';
import { createBorderRefiner, resolveTerritories } from './realMapTerritories.js';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const PRESET_DIR = path.resolve(SCRIPT_DIR, '../../src/presets/maps');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));

function findDataFile(folder, stem) {
  const name = fs.readdirSync(folder).find((file) => file.includes(stem) && file.endsWith('.geojson'));
  if (!name) throw new Error(`U ${folder} nema fajla ${stem}*.geojson.`);
  return path.join(folder, name);
}

// Rijeke i jezera: detaljni 10m podaci (uz evropski dodatak) kada postoje, inace 50m.
function readFeatures(folder, stem) {
  const files = fs.readdirSync(folder).filter((file) => file.includes(stem) && file.endsWith('.geojson'));
  const detailed = files.filter((file) => file.includes('10m'));
  const chosen = detailed.length ? detailed : files;
  if (chosen.length === 0) throw new Error(`U ${folder} nema fajla ${stem}*.geojson.`);
  return { features: chosen.flatMap((file) => readJson(path.join(folder, file)).features ?? []) };
}

function placeTerritoryCities(grid, projection, owned, used, cities = []) {
  const names = [];
  const cityCells = [];
  cities.forEach(([name, lat, lon]) => {
    const cell = placeCity(grid, projection, owned, used, lat, lon);
    if (cell === null) return;
    used.add(cell);
    names.push(name);
    cityCells.push(cell);
  });
  return { cities: names, cityCells };
}

function ownedCells(landCells, holders, key) {
  return new Set(landCells.filter((_, cellIndex) => holders[cellIndex] === key));
}

function buildPreset(config, folder, configDir) {
  const countries = readJson(findDataFile(folder, `${config.countriesResolution ?? '50m'}_admin_0_countries`));
  const projection = createProjection(config.bbox);
  const { territories, splits, keysByName } = resolveTerritories(config, countries, configDir);
  const refine = createBorderRefiner({ projection, splits, keysByName, fixes: config.borderFixes });
  const { grid, landCells, holders } = rasterizeTerritories(projection, territories, { minPiece: config.minPiece ?? 25, refine });
  const used = new Set();
  const states = config.states.map((state, index) => {
    if (state.type === 'confederation') {
      const memberStates = (state.memberStates ?? []).map((member, memberIndex) => {
        const key = `s${index}m${memberIndex}`;
        const owned = ownedCells(landCells, holders, key);
        if (owned.size === 0) throw new Error(`Clanica ${member.name} nema nijednu celiju na mapi (provjeri poligone/bbox).`);
        const placed = placeTerritoryCities(grid, projection, owned, used, member.cities);
        return {
          name: member.name,
          startingBudgetEur: member.startingBudgetEur,
          territoryKm2: owned.size * MAP_CELL_KM2,
          color: member.color,
          ...placed,
          contributionPercent: member.contributionPercent ?? 50
        };
      });
      return {
        key: `s${index}`,
        name: state.name,
        type: 'confederation',
        startingBudgetEur: state.startingBudgetEur,
        territoryKm2: 0,
        color: state.color,
        memberStates
      };
    }
    const key = `s${index}`;
    const owned = ownedCells(landCells, holders, key);
    if (owned.size === 0) throw new Error(`Drzava ${state.name} nema nijednu celiju na mapi (provjeri bbox).`);
    const placed = placeTerritoryCities(grid, projection, owned, used, state.cities);
    return {
      key, name: state.name, type: 'standard', startingBudgetEur: state.startingBudgetEur, territoryKm2: owned.size * MAP_CELL_KM2,
      color: state.color, ...placed
    };
  });
  const decor = buildRealDecor({
    projection, grid, landCells,
    rivers: readFeatures(folder, 'rivers'),
    lakes: readFeatures(folder, 'lakes'),
    forestShare: config.forestShare,
    options: config.decor
  });
  const template = {
    id: config.id, name: config.name, description: config.description, suggestedStartYear: config.suggestedStartYear,
    recommendedPlayers: { min: 1, max: Math.min(8, states.length) }, generatorVersion: MAP_GENERATOR_VERSION, seed: config.seed,
    states, decor, geography: { cols: grid.cols, rows: grid.rows, landCells, holders }
  };
  const scenario = withPresetNationalities(config.scenario, template.id);
  if (scenario) template.scenario = scenario;
  return template;
}

// Citljiv JSON: zaglavlje i drzave uvucene, velike liste celija u jednom redu.
function formatPreset(template) {
  const head = JSON.stringify({ ...template, decor: undefined, geography: undefined }, null, 2).replace(/\n}$/, '');
  const { cols, rows, landCells, holders } = template.geography;
  return `${head},\n  "decor": ${JSON.stringify(template.decor)},\n  "geography": {\n    "cols": ${cols},\n    "rows": ${rows},\n`
    + `    "landCells": ${JSON.stringify(landCells)},\n    "holders": ${JSON.stringify(holders)}\n  }\n}\n`;
}

function main() {
  const [configPath, folder] = process.argv.slice(2);
  if (!configPath || !folder) throw new Error('Upotreba: buildRealMapPreset.js <config.json> <natural-earth-folder>');
  const absoluteConfig = path.resolve(configPath);
  const template = buildPreset(readJson(absoluteConfig), folder, path.dirname(absoluteConfig));
  const file = path.join(PRESET_DIR, `${template.id}.json`);
  fs.writeFileSync(file, formatPreset(template));
  console.log(JSON.stringify({
    file, cells: template.geography.landCells.length, grid: `${template.geography.cols}x${template.geography.rows}`,
    rivers: template.decor.edits.rivers.added.length, lakes: template.decor.edits.lakes.added.length,
    states: template.states.flatMap((state) => (state.memberStates
      ? [`${state.name} (konfederacija)`, ...state.memberStates.map((member) => `  ${member.name}: ${member.territoryKm2} km², ${member.cities.length} gradova`)]
      : [`${state.name}: ${state.territoryKm2} km², ${state.cities.length} gradova`]))
  }, null, 2));
}

try {
  main();
} catch (error) {
  console.error(error.message);
  process.exit(1);
}
