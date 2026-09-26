import { buildCityPlan, buildNameKeySet, findDuplicateName } from './economyEngine.js';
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
function buildCreationCityPlans(entries, result, cityNames) {
  const cellCounts = result ? countCellsByOwner(result.keys) : null;
  const usedKeys = buildNameKeySet(Object.values(cityNames).flat());
  return entries.filter((entry) => entry.km2 > 0).map((entry) => ({
    key: entry.key,
    name: entry.name,
    km2: entry.km2,
    cities: buildCityPlan({
      km2: entry.km2,
      cellCount: cellCounts ? cellCounts.get(entry.key) ?? 0 : Infinity,
      stateName: entry.name,
      names: cityNames[entry.key] ?? [],
      usedKeys
    })
  }));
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
  buildCreationCityMarkers,
  buildCreationCityPlans,
  findDuplicateCityName,
  findNearestFreeCityCell,
  resolveCityCellsForSubmit,
  resolveCityNamesForSubmit,
  updateCityCellDraft,
  updateCityNameDraft
};
