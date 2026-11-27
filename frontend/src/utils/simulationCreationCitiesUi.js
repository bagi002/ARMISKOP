import {
  MAX_NAMED_CITIES_PER_STATE, buildCityPlan, buildNameKeySet, findDuplicateName, nameKey, resolveCityCount
} from './economyEngine.js';
import {
  cellCenterX,
  cellCenterY,
  countCellsByOwner,
  createHexGrid,
  listCellsOfOwner,
  placeCities,
  resolveCityCells
} from './mapEngine.js';
import { buildCityMarkers } from './cityEconomyUi.js';

// Plan gradova za svaku teritorijalnu drzavu iz nacrta; broj celija dolazi iz rasporeda na mapi.
// Podrazumevana imena su jedinstvena u svetu i ne ponavljaju imena koja je korisnik uneo.
// cityWeights: { kljuc: [istorijska velicina grada | null] } iz scenarija (REQ-SW-710), isto kao na serveru.
function buildCreationCityPlans(entries, result, cityNames, cityWeights = {}) {
  const cellCounts = result ? countCellsByOwner(result.keys) : null;
  const usedKeys = buildNameKeySet(Object.values(cityNames).flat());
  return entries.filter((entry) => entry.km2 > 0).map((entry) => {
    const cellCount = cellCounts ? cellCounts.get(entry.key) ?? 0 : Infinity;
    return {
      key: entry.key,
      name: entry.name,
      km2: entry.km2,
      areaCount: resolveCityCount(entry.km2, cellCount),
      maxCount: Math.min(MAX_NAMED_CITIES_PER_STATE, cellCount),
      cities: buildCityPlan({
        km2: entry.km2,
        cellCount,
        stateName: entry.name,
        names: cityNames[entry.key] ?? [],
        usedKeys,
        weights: cityWeights[entry.key] ?? []
      })
    };
  });
}

// Dodatni grad (REQ-SW-710): imena plana se zamrzavaju (i podrazumevana), pa se dodaje jedinstveno novo ime.
function addCityNameDraft(cityNames, plan, plans) {
  if (plan.cities.length >= plan.maxCount) return cityNames;
  const used = new Set(plans.flatMap((entry) => entry.cities.map((city) => nameKey(city.name))));
  let number = plan.cities.length + 1;
  while (used.has(nameKey(`${plan.name} grad ${number}`))) number += 1;
  return { ...cityNames, [plan.key]: [...plan.cities.map((city) => city.name), `${plan.name} grad ${number}`] };
}

// Uklanja se samo zadnji grad preko broja po povrsini.
function canRemoveLastCity(plan) {
  return plan.cities.length > plan.areaCount;
}

function removeLastCityDraft(cityNames, cityCells, plan) {
  if (!canRemoveLastCity(plan)) return { cityNames, cityCells };
  const count = plan.cities.length - 1;
  return {
    cityNames: { ...cityNames, [plan.key]: (cityNames[plan.key] ?? []).slice(0, count) },
    cityCells: { ...cityCells, [plan.key]: (cityCells[plan.key] ?? []).slice(0, count) }
  };
}

// Isti deterministicki polozaji (uz rucna pomeranja) koje server upisuje pri kreiranju.
function buildCreationCityMarkers(plans, result, cityCells = {}) {
  if (!result) return [];
  const placements = placeCities({
    cols: result.cols,
    rows: result.rows,
    cells: result.cells,
    owners: result.keys,
    counts: new Map(plans.map((plan) => [plan.key, plan.cities.length]))
  });
  const cities = plans.flatMap((plan) => {
    const overrides = cityCells[plan.key] ?? [];
    const cells = resolveCityCells(placements.get(plan.key) ?? [], overrides, listCellsOfOwner(result.cells, result.keys, plan.key));
    return plan.cities
      .filter((city) => cells[city.index] !== undefined)
      .map((city) => ({
        ...city,
        id: `${plan.key}-${city.index}`,
        ownerKey: plan.key,
        cell: cells[city.index],
        isMoved: overrides[city.index] !== undefined && overrides[city.index] === cells[city.index]
      }));
  });
  return buildCityMarkers(result, cities);
}

// Najbliza celija iste drzave koju ne zauzima drugi grad.
function findNearestFreeCityCell(result, ownerKey, point, occupiedCells) {
  const grid = createHexGrid(result.cols, result.rows);
  let best;
  let bestDistance = Infinity;
  result.cells.forEach((cell, index) => {
    if (result.keys[index] !== ownerKey || occupiedCells.has(cell)) return;
    const distance = (cellCenterX(grid, cell) - point.x) ** 2 + (cellCenterY(grid, cell) - point.y) ** 2;
    if (distance < bestDistance) {
      bestDistance = distance;
      best = cell;
    }
  });
  return best;
}

function updateCityNameDraft(cityNames, key, index, value) {
  const names = [...(cityNames[key] ?? [])];
  names[index] = value;
  return { ...cityNames, [key]: names };
}

function updateCityCellDraft(cityCells, key, index, cell) {
  const cells = [...(cityCells[key] ?? [])];
  cells[index] = cell;
  return { ...cityCells, [key]: cells };
}

// Ime grada koje se ponavlja u svetu (korisnik je uneo isto ime dva puta) ili null.
function findDuplicateCityName(plans) {
  return findDuplicateName(plans.flatMap((plan) => plan.cities.map((city) => city.name)));
}

// Salju se konacna imena (unesena ili podrazumevana iz pregleda) da bi server upisao isto sto korisnik vidi.
function resolveCityNamesForSubmit(plans) {
  return Object.fromEntries(plans.map((plan) => [plan.key, plan.cities.map((city) => city.name)]));
}

function resolveCityCellsForSubmit(markers) {
  const cells = {};
  markers.forEach((marker) => {
    cells[marker.ownerKey] = cells[marker.ownerKey] ?? [];
    cells[marker.ownerKey][marker.index] = marker.cell;
  });
  return cells;
}

export {
  addCityNameDraft,
  canRemoveLastCity,
  removeLastCityDraft,
  buildCreationCityMarkers,
  buildCreationCityPlans,
  findDuplicateCityName,
  findNearestFreeCityCell,
  resolveCityCellsForSubmit,
  resolveCityNamesForSubmit,
  updateCityCellDraft,
  updateCityNameDraft
};
