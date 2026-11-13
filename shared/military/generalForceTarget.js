import { resolveDefaultPersonnel } from '../weapons/unitFormationPolicy.js';
import { borderCellsByNeighbor, friendlyStates } from './generalPeacePlanner.js';

// Mirnodopska snaga AI vojske (REQ-SW-463): drzava drzi bar osnovnu odbranu i prati prosjecnu snagu drugih drzava
// po celiji teritorije, koliko joj budzet dozvoljava. Manjak se pokriva puskama za nove pjesadijske jedinice.
const CELLS_PER_BASE_UNIT = 400;
const MAX_NEW_UNITS_PER_TURN = 3;
// Udio prosjecne snage stranih susjeda koji drzava drzi (REQ-SW-499): prosjek po celiji cijele mape je nizak
// kada mapa ima mnogo slabih drzava, pa slaba drzava uz jake susjede ne bi rasla.
const NEIGHBOR_PARITY_SHARE = 0.5;

// Clanica konfederacije nema svoju vojsku, pa susjed je sila koja drzi vojsku: konfederacija ili drzava sama.
function resolveNeighborParity(world) {
  if (!world.grid || !world.holderByCell) return 0;
  const powers = new Set([...borderCellsByNeighbor(world, friendlyStates(world)).keys()]
    .map((id) => world.confederationOf?.get(Number(id)) ?? Number(id))
    .filter((id) => !world.ownStates.has(id)));
  if (powers.size === 0) return 0;
  const total = world.units.filter((unit) => powers.has(Number(unit.stateId))).reduce((sum, unit) => sum + unit.strength, 0);
  return NEIGHBOR_PARITY_SHARE * (total / powers.size);
}

function sumBy(units, pick) {
  const totals = new Map();
  units.forEach((unit) => totals.set(pick(unit), (totals.get(pick(unit)) ?? 0) + unit.strength));
  return totals;
}

// world: loadGeneralWorld (units, ownStates, cellCounts, stateArmyCount). Vraca manjak jedinica drzave i ovoj vojsci.
function resolveForceTarget(world) {
  const ownCells = [...world.ownStates].reduce((sum, id) => sum + (world.cellCounts.get(Number(id)) ?? 0), 0);
  const ownUnits = world.units.filter((unit) => unit.stateId === world.stateId);
  const ownStrength = ownUnits.reduce((sum, unit) => sum + unit.strength, 0);
  const foreignStrength = sumBy(world.units.filter((unit) => !world.ownStates.has(unit.stateId)), (unit) => unit.stateId);
  let foreignCells = 0;
  let foreignTotal = 0;
  world.cellCounts.forEach((cells, stateId) => {
    if (world.ownStates.has(Number(stateId)) || cells <= 0) return;
    foreignCells += cells;
    foreignTotal += foreignStrength.get(Number(stateId)) ?? 0;
  });
  const parityStrength = Math.max(foreignCells > 0 ? (foreignTotal / foreignCells) * ownCells : 0, resolveNeighborParity(world));
  const foreignUnitCount = world.units.filter((unit) => !world.ownStates.has(unit.stateId)).length;
  const unitStrength = ownUnits.length > 0 ? ownStrength / ownUnits.length : foreignUnitCount > 0 ? foreignTotal / foreignUnitCount : 0;
  const parityUnits = unitStrength > 0 ? Math.ceil(Math.max(0, parityStrength - ownStrength) / unitStrength) : 0;
  const baseUnits = Math.max(0, Math.max(1, Math.round(ownCells / CELLS_PER_BASE_UNIT)) - ownUnits.length);
  const missingUnits = Math.max(parityUnits, baseUnits);
  const armyCount = Math.max(1, world.stateArmyCount ?? 1);
  return {
    ownCells, ownUnits: ownUnits.length, parityStrength, ownStrength, missingUnits,
    armyMissingUnits: Math.min(MAX_NEW_UNITS_PER_TURN, Math.ceil(missingUnits / armyCount))
  };
}

// Puske koje vojska treba za nove jedinice ovog poteza (Rezerva i ugovori se oduzimaju u resolveFormationGaps).
function resolveForceRifles(world) {
  if (!world) return 0;
  return resolveForceTarget(world).armyMissingUnits * resolveDefaultPersonnel('infantry');
}

export { CELLS_PER_BASE_UNIT, resolveForceRifles, resolveForceTarget };
