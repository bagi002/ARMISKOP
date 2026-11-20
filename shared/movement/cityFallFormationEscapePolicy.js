import { cellDistanceKm } from './battleRules.js';

// Evakuacija rezervnog sastava pri padu grada (REQ-SW-536): 50% gubitak, aktivacija,
// premjestaj u najblizi neokupirani grad.
// Vazduhoplovstvo pri padu grada / gubitku baze (REQ-SW-567): isti gubitak, premjestaj u
// najblizi grad ili vazduhoplovnu bazu koje jos drzi.
const CITY_FALL_FORMATION_LOSS_PERCENT = 50;
const CITY_FALL_AIR_LOSS_PERCENT = CITY_FALL_FORMATION_LOSS_PERCENT;

function applyPercentLoss(value, percent = CITY_FALL_FORMATION_LOSS_PERCENT) {
  const total = Math.max(0, Math.floor(Number(value) || 0));
  const ratio = Math.min(100, Math.max(0, Number(percent) || 0));
  const lost = Math.floor((total * ratio) / 100);
  return { kept: total - lost, lost };
}

function normalizeOwnStates(ownStateIds) {
  return ownStateIds instanceof Set
    ? new Set([...ownStateIds].map(Number))
    : new Set([...(ownStateIds ?? [])].map(Number));
}

function isUnoccupiedOwnCity(city, holderByCell, ownStateIds) {
  const holder = Number(holderByCell.get(Number(city.map_cell ?? city.cell)));
  if (!ownStateIds.has(holder)) return false;
  return holder === Number(city.state_id ?? city.stateId);
}

function isHeldOwnCity(city, holderByCell, ownStateIds) {
  const holder = Number(holderByCell.get(Number(city.map_cell ?? city.cell)));
  return ownStateIds.has(holder);
}

function isHeldOwnAirBase(base, holderByCell, ownStateIds) {
  const cell = Number(base.map_cell ?? base.cell);
  const holder = Number(holderByCell.get(cell));
  return Number.isInteger(cell) && ownStateIds.has(holder);
}

function pickNearestCell(candidates, grid, fromCell) {
  const ranked = candidates
    .map((cell) => ({ cell, distance: cellDistanceKm(grid, fromCell, cell) }))
    .sort((left, right) => left.distance - right.distance || left.cell - right.cell);
  return ranked[0]?.cell ?? null;
}

// Najblizi neokupirani grad svojih drzava; inace najblizi grad koji jos drze.
function resolveNearestEscapeCityCell({
  grid, fromCell, cities, holderByCell, ownStateIds, excludeCells = new Set()
}) {
  const own = normalizeOwnStates(ownStateIds);
  const excluded = new Set([...excludeCells].map(Number));
  const rank = (preferUnoccupied) => cities
    .filter((city) => {
      const cell = Number(city.map_cell ?? city.cell);
      if (!Number.isInteger(cell) || excluded.has(cell)) return false;
      return preferUnoccupied
        ? isUnoccupiedOwnCity(city, holderByCell, own)
        : isHeldOwnCity(city, holderByCell, own);
    })
    .map((city) => Number(city.map_cell ?? city.cell));
  return pickNearestCell(rank(true), grid, fromCell)
    ?? pickNearestCell(rank(false), grid, fromCell);
}

// Najblizi baza avijacije: neokupirani grad, pa grad koji drzi, pa vazduhoplovna baza koju drzi.
function resolveNearestEscapeAirCell({
  grid, fromCell, cities, airBases = [], holderByCell, ownStateIds, excludeCells = new Set()
}) {
  const own = normalizeOwnStates(ownStateIds);
  const excluded = new Set([...excludeCells].map(Number));
  const cityCells = (preferUnoccupied) => cities
    .filter((city) => {
      const cell = Number(city.map_cell ?? city.cell);
      if (!Number.isInteger(cell) || excluded.has(cell)) return false;
      return preferUnoccupied
        ? isUnoccupiedOwnCity(city, holderByCell, own)
        : isHeldOwnCity(city, holderByCell, own);
    })
    .map((city) => Number(city.map_cell ?? city.cell));
  const baseCells = airBases
    .filter((base) => {
      const cell = Number(base.map_cell ?? base.cell);
      return Number.isInteger(cell) && !excluded.has(cell) && isHeldOwnAirBase(base, holderByCell, own);
    })
    .map((base) => Number(base.map_cell ?? base.cell));

  return pickNearestCell(cityCells(true), grid, fromCell)
    ?? pickNearestCell(cityCells(false), grid, fromCell)
    ?? pickNearestCell(baseCells, grid, fromCell);
}

export {
  CITY_FALL_AIR_LOSS_PERCENT,
  CITY_FALL_FORMATION_LOSS_PERCENT,
  applyPercentLoss,
  resolveNearestEscapeAirCell,
  resolveNearestEscapeCityCell
};
