import { createHexGrid, neighborIndex } from './hexGrid.js';

// Magla rata za gerilu (REQ-SW-1150): tuđa gerilska jedinica se ne vidi iz običnog vidokruga, nego samo kada je
// na istom ili susjednom polju kao jedinica moje strane, ili kada se bori u bitki moje strane. Matična država
// (vlasnik, osnivač ili sponzor vlade u egzilu) svoju gerilu vidi uvijek, jer je za nju to saveznička jedinica.
const GUERRILLA_DETECTION_RANGE = 1;
const GUERRILLA_FOG_NOTE = 'Tuđa gerila se vidi samo kada je na istom ili susjednom polju kao tvoja jedinica ili u tvojoj bitki.';

function hasCell(unit) {
  return unit?.cell !== null && unit?.cell !== undefined && Number.isInteger(Number(unit.cell));
}

function isGuerrillaUnit(unit) {
  return Boolean(unit?.isGuerrilla);
}

// Polja na kojima moja strana uočava gerilu: polje jedinice i susjedi do GUERRILLA_DETECTION_RANGE koraka.
function resolveSpottingCells(map, spotters) {
  const grid = createHexGrid(map.cols, map.rows);
  const cells = new Set(spotters.filter(hasCell).map((unit) => Number(unit.cell)));
  let frontier = [...cells];
  for (let step = 0; step < GUERRILLA_DETECTION_RANGE; step += 1) {
    const next = [];
    for (const cell of frontier) {
      for (let direction = 0; direction < 6; direction += 1) {
        const neighbor = neighborIndex(grid, cell, direction);
        if (neighbor >= 0 && !cells.has(neighbor)) {
          cells.add(neighbor);
          next.push(neighbor);
        }
      }
    }
    frontier = next;
  }
  return cells;
}

// alliedBattleIds: bitke u kojima moja strana učestvuje.
function isGuerrillaSpotted(unit, { spottingCells, alliedBattleIds }) {
  if (unit.engagedBattleId !== null && unit.engagedBattleId !== undefined && alliedBattleIds.has(Number(unit.engagedBattleId))) return true;
  return hasCell(unit) && spottingCells.has(Number(unit.cell));
}

// Uočava li strana sa jedinicama spotters ovu gerilsku jedinicu (napad na uočenu gerilu, REQ-SW-1170).
// map: { cols, rows } (mapa ili heks mreža).
function canSpotGuerrilla({ map, guerrilla, spotters = [], alliedBattleIds = [] }) {
  return isGuerrillaSpotted(guerrilla, {
    spottingCells: resolveSpottingCells(map, spotters),
    alliedBattleIds: new Set([...alliedBattleIds].map(Number))
  });
}

// Uklanja tuđe neuočene gerilske jedinice; ostale jedinice dalje idu kroz običnu maglu rata.
// isAllied(unit): jedinica moje strane (moje države, konfederacija, sponzorisane vlade, poslate savezniku).
function hideUnspottedGuerrillas({ map, units = [], isAllied, alliedBattleIds = [] }) {
  const foreignGuerrillas = units.filter((unit) => isGuerrillaUnit(unit) && !isAllied(unit));
  if (!foreignGuerrillas.length) return units;
  const context = {
    spottingCells: resolveSpottingCells(map, units.filter((unit) => isAllied(unit))),
    alliedBattleIds: new Set([...alliedBattleIds].map(Number))
  };
  const hidden = new Set(foreignGuerrillas.filter((unit) => !isGuerrillaSpotted(unit, context)).map((unit) => unit.id));
  return hidden.size ? units.filter((unit) => !hidden.has(unit.id)) : units;
}

export { GUERRILLA_DETECTION_RANGE, GUERRILLA_FOG_NOTE, canSpotGuerrilla, hideUnspottedGuerrillas, isGuerrillaSpotted, isGuerrillaUnit };
