import { MAP_CELL_KM2 } from './constants.js';
import { createDomainContext, toNormalizedPoint } from './domainContext.js';
import { cellCenterX, cellCenterY, createHexGrid } from './hexGrid.js';

// Gotova geografija predefinisane mape (REQ-SW-594): ceo raspored celija umjesto generisanog kontinenta.
// geography: { cols, rows, landCells: [celija], holders: [kljucRasporeda po celiji] }; kljucevi su s0, s0m1, ...
const MAX_GRID_SIDE = 400;

function fail(message) {
  throw new Error(`Geografija mape: ${message}`);
}

function normalizeFixedGeography(geography, validKeys = null) {
  if (!geography || typeof geography !== 'object') fail('neispravan zapis.');
  const cols = Number(geography.cols);
  const rows = Number(geography.rows);
  if (![cols, rows].every((side) => Number.isInteger(side) && side > 0 && side <= MAX_GRID_SIDE)) fail('neispravna velicina mreze.');
  const landCells = Array.isArray(geography.landCells) ? geography.landCells : [];
  const holders = Array.isArray(geography.holders) ? geography.holders.map(String) : [];
  if (landCells.length === 0 || landCells.length !== holders.length) fail('svaka celija kopna mora imati drzavu.');
  const seen = new Set();
  landCells.forEach((cell) => {
    if (!Number.isInteger(cell) || cell < 0 || cell >= cols * rows) fail('celija je van mreze.');
    if (seen.has(cell)) fail('celija se ponavlja.');
    seen.add(cell);
  });
  if (validKeys) {
    const unknown = holders.find((key) => !validKeys.has(key));
    if (unknown) fail(`nepoznata drzava "${unknown}".`);
  }
  return { cols, rows, landCells: [...landCells], holders };
}

function countGeographyCells(geography) {
  const counts = new Map();
  geography.holders.forEach((key) => counts.set(key, (counts.get(key) ?? 0) + 1));
  return counts;
}

function geographyKm2(geography, cellKm2 = MAP_CELL_KM2) {
  return new Map([...countGeographyCells(geography)].map(([key, count]) => [key, count * cellKm2]));
}

// Polozaj drzave = teziste njenih celija, normalizovano kao i ostali polozaji (granice kopna).
function computeGeographyAnchors(geography) {
  const grid = createHexGrid(geography.cols, geography.rows);
  const domain = createDomainContext(grid, geography.landCells);
  const sums = new Map();
  geography.landCells.forEach((cell, index) => {
    const key = geography.holders[index];
    const sum = sums.get(key) ?? { x: 0, y: 0, count: 0 };
    sum.x += cellCenterX(grid, cell);
    sum.y += cellCenterY(grid, cell);
    sum.count += 1;
    sums.set(key, sum);
  });
  return new Map([...sums].map(([key, sum]) => [key, toNormalizedPoint(domain, sum.x / sum.count, sum.y / sum.count)]));
}

export { computeGeographyAnchors, countGeographyCells, geographyKm2, normalizeFixedGeography };
