import path from 'node:path';
import sqlite3 from 'sqlite3';
import { MAP_GENERATOR_VERSION, computeGeographyAnchors, createDefaultDecorSettings, createHexGrid, neighborIndex, cellAtPoint, cellCenterX, cellCenterY } from '../../shared/map/index.js';
import { resolveCityCount } from '../../shared/economy/cityPlanPolicy.js';
import { validateMapTemplate } from '../src/services/maps/mapTemplateFormat.js';

const cols = 100;
const rows = 160;
const coast = [
  [5, 38, 55], [12, 31, 60], [20, 26, 64], [28, 29, 66], [36, 24, 65],
  [44, 27, 61], [52, 23, 58], [60, 27, 61], [68, 32, 57], [75, 35, 54],
  [80, 37, 53], [84, 34, 57], [89, 26, 65], [94, 18, 68], [99, 22, 65],
  [104, 26, 68], [109, 20, 70], [114, 18, 66], [119, 22, 61], [124, 26, 64],
  [129, 23, 67], [134, 27, 73], [139, 34, 78], [144, 40, 76], [149, 48, 69], [153, 55, 62]
];

const regions = [
  { key: 's1', name: 'Ten i ledene doline', color: '#b8c5c6', budget: 110000, center: [45, 12], cities: [['Ten', 45, 12], ['Belo Drvo', 47, 21], ['Stare doline', 39, 17], ['Zaleđeni breg', 49, 8]] },
  { key: 's0m0', name: 'Sever - kuća Stark', color: '#88928a', budget: 720000, center: [43, 58], cities: [['Zimovrel', 43, 57], ['Bela Luka', 57, 67], ['Poslednje Ognjište', 49, 44], ['Crni Zamak', 43, 38], ['Šanac Kejlin', 42, 76], ['Dubokošumski Mot', 30, 48]] },
  { key: 's0m1', name: 'Rečne zemlje - kuća Tali', color: '#47759a', budget: 560000, center: [43, 92], cities: [['Rekotočje', 37, 92], ['Harenhol', 49, 97], ['Blizanci', 43, 86], ['Morska Straža', 30, 88]] },
  { key: 's0m2', name: 'Dolina - kuća Erin', color: '#7d9bb5', budget: 590000, center: [61, 91], cities: [['Orlovo Gnezdo', 61, 90], ['Galebograd', 66, 94], ['Mesečeve kapije', 57, 94]] },
  { key: 's0m3', name: 'Zapadne zemlje - kuća Lanister', color: '#a43b36', budget: 900000, center: [27, 105], cities: [['Kasterli Stena', 22, 104], ['Lanisluka', 21, 107], ['Zlatni Zub', 31, 101]] },
  { key: 's0m4', name: 'Prostranstvo - kuća Tirel', color: '#679052', budget: 840000, center: [34, 121], cities: [['Visoki Vrt', 33, 118], ['Starigrad', 24, 128], ['Rogov Breg', 34, 130], ['Ešford', 41, 118]] },
  { key: 's0m5', name: 'Krunske zemlje - kuća Barateon', color: '#a97485', budget: 820000, center: [56, 106], cities: [['Kraljeva Luka', 61, 106], ['Sumrakgrad', 62, 102], ['Rozbi', 57, 104]] },
  { key: 's0m6', name: 'Olujne zemlje - kuća Barateon', color: '#d3b153', budget: 510000, center: [57, 119], cities: [['Olujni Kraj', 62, 117], ['Letnjidvor', 51, 123], ['Grifonovo Gnezdo', 60, 123]] },
  { key: 's0m7', name: 'Dorna - kuća Martel', color: '#d9864d', budget: 550000, center: [57, 140], cities: [['Sunčevo Koplje', 73, 138], ['Gvozdenšuma', 53, 134], ['Zvezdopad', 38, 139], ['Pakleni Breg', 51, 145], ['Dasčani Grad', 69, 141]] },
  { key: 's2', name: 'Ledena obala', color: '#719da5', budget: 90000, center: [32, 25], cities: [['Ledena obala', 29, 22], ['Šaka Prvih ljudi', 35, 18], ['Most lobanja', 32, 36], ['Zaleđena šuma', 35, 30]] },
  { key: 's3', name: 'Slobodni narod Istočne obale', color: '#91b7b1', budget: 100000, center: [57, 25], cities: [['Surovi Dom', 59, 20], ['Krasterova kuća', 51, 30], ['Drhtavo more', 61, 29], ['Istočni breg', 56, 34]] }
];

function bounds(row) {
  const next = coast.findIndex(([y]) => y >= row);
  if (next < 0 || (next === 0 && row < coast[0][0])) return null;
  if (next === 0) return coast[0].slice(1);
  const [y0, left0, right0] = coast[next - 1];
  const [y1, left1, right1] = coast[next];
  const ratio = (row - y0) / (y1 - y0);
  return [left0 + (left1 - left0) * ratio + Math.sin(row * 0.73) * 0.9 + Math.sin(row * 0.24) * 1.3,
    right0 + (right1 - right0) * ratio + Math.sin(row * 0.61 + 1) * 0.9 + Math.sin(row * 0.21) * 1.2];
}

function regionAt(col, row) {
  if (row < 38) return [regions[0], regions[9], regions[10]].reduce((best, region) => {
    const distance = Math.hypot((col - region.center[0]) * 1.1, row - region.center[1]);
    return distance < best.distance ? { region, distance } : best;
  }, { region: null, distance: Infinity }).region;
  if (row < 81) return regions[1];
  return regions.slice(2, 9).reduce((best, region) => {
    const distance = Math.hypot((col - region.center[0]) * 1.1, row - region.center[1]);
    return distance < best.distance ? { region, distance } : best;
  }, { region: null, distance: Infinity }).region;
}

function makeGeography() {
  const geography = { cols, rows, landCells: [], holders: [] };
  for (let row = 0; row < rows; row += 1) {
    const limits = bounds(row);
    if (!limits) continue;
    for (let col = Math.ceil(limits[0]); col <= Math.floor(limits[1]); col += 1) {
      geography.landCells.push(row * cols + col);
      geography.holders.push(regionAt(col, row).key);
    }
  }
  return geography;
}

function makeTerritory(region, geography, anchors) {
  const cells = geography.landCells.filter((cell, index) => geography.holders[index] === region.key);
  if (resolveCityCount(cells.length * 100, cells.length) > region.cities.length) {
    throw new Error(`Broj gradova ne odgovara pravilima igre: ${region.name}.`);
  }
  const used = new Set();
  const cities = region.cities.slice(0, resolveCityCount(cells.length * 100, cells.length));
  const cityCells = cities.map(([, x, y]) => {
    const cell = cells.filter((candidate) => !used.has(candidate)).reduce((best, candidate) => {
      const distance = Math.hypot(candidate % cols - x, Math.floor(candidate / cols) - y);
      return distance < best.distance ? { cell: candidate, distance } : best;
    }, { cell: -1, distance: Infinity }).cell;
    if (cell < 0) throw new Error(`Nema celije za grad u ${region.name}.`);
    used.add(cell);
    return cell;
  });
  return {
    key: region.key, name: region.name, startingBudgetEur: region.budget,
    territoryKm2: cells.length * 100, color: region.color, anchor: anchors.get(region.key),
    cities: cities.map(([name]) => name), cityCells
  };
}

function checkConnectivity(geography) {
  const grid = createHexGrid(cols, rows);
  for (const region of regions) {
    const owned = new Set(geography.landCells.filter((cell, index) => geography.holders[index] === region.key));
    const queue = [owned.values().next().value];
    const visited = new Set(queue);
    for (let index = 0; index < queue.length; index += 1) {
      for (let direction = 0; direction < 6; direction += 1) {
        const next = neighborIndex(grid, queue[index], direction);
        if (owned.has(next) && !visited.has(next)) { visited.add(next); queue.push(next); }
      }
    }
    if (visited.size !== owned.size || !owned.size) throw new Error(`Nepovezana teritorija: ${region.name}.`);
  }
}

function makeScenario() {
  const armyNames = ['Ratnici Tena', 'Snage kuće Stark', 'Snage kuće Tali', 'Snage kuće Erin', 'Snage kuće Lanister', 'Snage kuće Tirel', 'Gradska straža Kraljeve Luke', 'Snage kuće Barateon', 'Snage kuće Martel', 'Ratnici Ledene obale', 'Ratnici Istočne obale'];
  const armies = Object.fromEntries(regions.map((region, index) => [region.name, [{ name: armyNames[index] }]]));
  armies[regions[1].name].push({ name: 'Noćna straža' });
  armies['Sedam kraljevstava'] = [{ name: 'Kraljevska garda' }];
  const relations = [
    [1, 2, 70], [1, 3, 60], [1, 4, -25], [2, 3, 70], [2, 4, -25],
    [3, 4, -20], [4, 5, 15], [4, 7, -15], [4, 8, -55], [5, 7, -20],
    [6, 7, 65], [6, 8, -25], [0, 1, -65], [0, 6, -45]
  ].map(([first, second, value]) => ({ a: regions[first].name, b: regions[second].name, value }));
  relations.push(...[9, 10].map((index) => ({ a: regions[index].name, b: regions[1].name, value: -65 })));
  const confederationRules = Object.fromEntries(regions.slice(1, 9).map((region) => [region.name, { armyAllowed: true, armyLimit: region.key === 's0m0' ? 10000 : 5000, unAllowed: false }]));
  return { armies, relations, treaties: [], startingInfrastructure: 45, confederationRules };
}

function makeDecor(geography) {
  const decor = createDefaultDecorSettings('westeros');
  decor.params.riverDensity = 0;
  decor.params.lakeShare = 0;
  const grid = createHexGrid(cols, rows);
  const land = new Set(geography.landCells);
  const rivers = [
    ['Trokraka', [[29, 91], [35, 93], [40, 94], [45, 96], [52, 98], [59, 97], [65, 98]]],
    ['Crveni krak', [[32, 101], [35, 98], [40, 96], [45, 96]]],
    ['Plavi krak', [[56, 86], [53, 90], [50, 93], [45, 96]]],
    ['Zeleni krak', [[40, 81], [42, 86], [43, 91], [45, 96]]],
    ['Crnovodna', [[36, 105], [41, 105], [46, 105], [51, 106], [57, 106], [63, 107]]],
    ['Mander', [[42, 113], [39, 116], [35, 118], [32, 121], [28, 124], [23, 126]]],
    ['Beli nož', [[42, 55], [45, 59], [48, 63], [52, 66], [56, 68]]],
    ['Crveni nož', [[37, 51], [39, 56], [41, 60], [45, 64], [52, 66]]],
    ['Zelenokrvna', [[44, 136], [49, 137], [54, 138], [59, 140], [65, 141], [72, 141]]],
    ['Torentina', [[32, 134], [34, 137], [37, 140], [40, 143]]]
  ];
  decor.edits.rivers.added = rivers.map(([name, points], index) => {
    const mapped = points.map(([col, row]) => [cellCenterX(grid, row * cols + col), cellCenterY(grid, row * cols + col)]);
    const runs = [];
    let current = [];
    for (let pointIndex = 1; pointIndex < mapped.length; pointIndex += 1) {
      const start = mapped[pointIndex - 1];
      const end = mapped[pointIndex];
      const steps = Math.ceil(Math.hypot(end[0] - start[0], end[1] - start[1]));
      for (let step = 0; step <= steps; step += 1) {
        const ratio = step / steps;
        const point = [start[0] + (end[0] - start[0]) * ratio, start[1] + (end[1] - start[1]) * ratio];
        if (land.has(cellAtPoint(grid, point[0], point[1]))) current.push(point);
        else if (current.length) { runs.push(current); current = []; }
      }
    }
    if (current.length) runs.push(current);
    const longest = runs.sort((left, right) => right.length - left.length)[0] ?? [];
    if (longest.length < 6) throw new Error(`Rijeka ${name} nema dovoljno kopnenih tačaka.`);
    return { id: `r${index + 1}`, name, points: longest };
  });
  return decor;
}

function buildTemplate() {
  const geography = makeGeography();
  checkConnectivity(geography);
  const anchors = computeGeographyAnchors(geography);
  const territories = regions.map((region) => makeTerritory(region, geography, anchors));
  return validateMapTemplate({
    id: 'moja-novo', name: 'Westeros: Sedam kraljevstava',
    description: 'Glavno kopno na pocetku Igre prijestolja, 298. godine: Robert Baratheon vlada, velike kuce su pod krunom, a iza Zida zivi slobodni narod. Bez ostrva i Essosa.',
    suggestedStartYear: 298, recommendedPlayers: { min: 1, max: 4 },
    generatorVersion: MAP_GENERATOR_VERSION, seed: 'westeros-kopno-298',
    states: [
      { key: 's0', name: 'Sedam kraljevstava', type: 'confederation', startingBudgetEur: 760000, territoryKm2: 0, color: '#822e38', memberStates: territories.slice(1, 9).map((territory) => ({ ...territory, contributionPercent: 20 })) },
      ...[territories[0], ...territories.slice(9)].map((territory) => ({ ...territory, type: 'standard' }))
    ],
    decor: makeDecor(geography), geography, scenario: makeScenario()
  });
}

const template = buildTemplate();
console.log(`Validna mapa: ${template.name}, ${template.geography.landCells.length} celija.`);
for (const state of [...template.states[0].memberStates, ...template.states.slice(1)]) {
  console.log(`${state.name}: ${state.territoryKm2} km2, ${state.cities.length} gradova`);
}

if (process.argv.includes('--update')) {
  const dbPath = path.resolve(process.env.ARMISKOP_DB_PATH || 'backend/data/armiskop.sqlite');
  const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READWRITE);
  db.run('UPDATE map_templates SET description = ?, payload_json = ?, generator_version = ?, updated_at = CURRENT_TIMESTAMP WHERE id = 1 AND name = ?',
    [template.description, JSON.stringify(template), template.generatorVersion, template.name],
    function onInsert(error) {
      if (error) { console.error(error.message); process.exitCode = 1; }
      else if (this.changes !== 1) { console.error('Mapa moja-1 nije pronađena ili je preimenovana.'); process.exitCode = 1; }
      else console.log('Ažurirano: moja-1');
      db.close();
    });
}