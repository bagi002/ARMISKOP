import { resolveDefaultPersonnel } from '../weapons/unitFormationPolicy.js';
import { resolveArmsRace } from './armsRacePolicy.js';

// Mirnodopska snaga AI vojske (REQ-SW-463, REQ-SW-499, REQ-SW-503): drzava drzi bar osnovnu odbranu i prati
// druge drzave po snazi, ljudstvu i svakoj kategoriji teskog naoruzanja (resolveArmsRace), koliko joj budzet
// dozvoljava. Manjak je broj novih jedinica: najveci od manjka snage, ljudstva i kategorija.
const CELLS_PER_BASE_UNIT = 400;
const MAX_NEW_UNITS_PER_TURN = 3;

function unitsForGap(entry, perUnit) {
  return perUnit > 0 && entry.gap > 0 ? Math.ceil(entry.gap / perUnit) : 0;
}

// world: loadGeneralWorld (units, ownStates, cellCounts, stateArmyCount). Vraca manjak jedinica drzave i ovoj vojsci;
// options.lead (REQ-SW-507) cilja snagu najjaceg susjeda (vodstvo).
function resolveForceTarget(world, options = {}) {
  const race = resolveArmsRace(world, options);
  const byKey = new Map(race.map((entry) => [entry.key, entry]));
  const ownCells = [...world.ownStates].reduce((sum, id) => sum + (world.cellCounts.get(Number(id)) ?? 0), 0);
  const ownUnits = world.units.filter((unit) => unit.stateId === world.stateId);
  const strength = byKey.get('strength');
  const foreignUnits = world.units.filter((unit) => !world.ownStates.has(unit.stateId));
  const foreignStrength = foreignUnits.reduce((sum, unit) => sum + unit.strength, 0);
  const unitStrength = ownUnits.length > 0 ? strength.own / ownUnits.length : foreignUnits.length > 0 ? foreignStrength / foreignUnits.length : 0;
  const parityUnits = unitsForGap(strength, unitStrength);
  const personnelUnits = unitsForGap(byKey.get('personnel'), resolveDefaultPersonnel('infantry'));
  const categoryUnits = race.filter((entry) => entry.key !== 'strength' && entry.key !== 'personnel')
    .reduce((best, entry) => Math.max(best, unitsForGap(entry, entry.perUnit)), 0);
  const baseUnits = Math.max(0, Math.max(1, Math.round(ownCells / CELLS_PER_BASE_UNIT)) - ownUnits.length);
  const rawMissing = Math.max(parityUnits, personnelUnits, categoryUnits, baseUnits);
  // forceTargetFactor (REQ-SW-693): KF vs separatist — vise novih jedinica dok zaostaje.
  const factor = Math.max(1, Number(options.forceTargetFactor ?? world?.forceTargetFactor) || 1);
  const missingUnits = Math.ceil(rawMissing * factor);
  const armyCount = Math.max(1, world.stateArmyCount ?? 1);
  return {
    ownCells, ownUnits: ownUnits.length, parityStrength: strength.target, ownStrength: strength.own, missingUnits, race,
    forceTargetFactor: factor,
    armyMissingUnits: Math.min(MAX_NEW_UNITS_PER_TURN, Math.ceil(missingUnits / armyCount))
  };
}

// Puske koje vojska treba za nove jedinice ovog poteza (Rezerva i ugovori se oduzimaju u resolveFormationGaps).
function resolveForceRifles(world) {
  if (!world) return 0;
  return resolveForceTarget(world).armyMissingUnits * resolveDefaultPersonnel('infantry');
}

export { CELLS_PER_BASE_UNIT, resolveForceRifles, resolveForceTarget };
