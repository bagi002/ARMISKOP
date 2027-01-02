import { resolveFreeBlocks } from './generalBlocks.js';
import { distanceKm, resolveFrontCells } from './generalGeometry.js';
import { resolveActiveTarget } from './generalNeighborThreat.js';
import { resolvePeriodActivePercent } from './reform/periodOrganization.js';
import { borderCellsByNeighbor, friendlyStates } from './generalPeacePlanner.js';

// Rezervni sastav (REQ-SW-398, REQ-SW-521): vojska drzi spremnu (aktivnu i u aktivaciji) bar ciljnu snagu
// iz resolveActiveTarget. Manjak aktivira rezervni sastav najblizi granici; u rezervni sastav ide samo blok
// iznad cilja, daleko od rata (farKm) i na svojoj teritoriji, najudaljeniji od granice prvi (REQ-SW-494, REQ-SW-496);
// u potezu sa aktivacijom nista ne ide u rezervni sastav.
function minDistance(world, cell, cells) {
  return cells.reduce((best, other) => Math.min(best, distanceKm(world, cell, other)), Infinity);
}

function formatStrength(value) {
  return Math.round(value).toLocaleString('sr-Latn');
}

function reserveGroups(army, world) {
  return army.groups.filter((group) => group.formationStatus === 'reserve').map((group) => {
    const units = world.armyUnits.filter((unit) => unit.formationOwnerId === group.id);
    const cells = units.filter((unit) => unit.cell !== null).map((unit) => unit.cell);
    return { group, cells, strength: units.reduce((sum, unit) => sum + unit.strength, 0) };
  });
}

function planActivations(army, world, params, borderCells, readiness) {
  const enemyCells = world.units.filter((unit) => world.enemyStates.has(unit.stateId) && unit.cell !== null).map((unit) => unit.cell);
  const actions = [];
  const rest = [];
  reserveGroups(army, world).forEach((entry) => {
    const near = entry.cells.some((cell) => minDistance(world, cell, enemyCells) <= params.activateKm);
    if (!near && !world.sectorDeficit) {
      rest.push(entry);
      return;
    }
    readiness.ready += entry.strength;
    actions.push({ kind: 'activate', groupId: entry.group.id, reason: near ? `${entry.group.name}: neprijatelj bliže od ${params.activateKm} km` : `${entry.group.name}: sektor fronta ima manjak snage` });
  });
  const byBorder = rest.map((entry) => ({ ...entry, km: Math.min(...entry.cells.map((cell) => minDistance(world, cell, borderCells)), Infinity) }))
    .sort((left, right) => left.km - right.km || right.strength - left.strength);
  for (const entry of byBorder) {
    if (readiness.ready >= readiness.target) break;
    readiness.ready += entry.strength;
    actions.push({ kind: 'activate', groupId: entry.group.id, reason: `${entry.group.name}: spremna snaga ${formatStrength(readiness.ready - entry.strength)} ispod cilja ${formatStrength(readiness.target)}` });
  }
  return actions;
}

function planReserveEntries(world, params, borderCells, readiness) {
  const warCells = [
    ...world.units.filter((unit) => world.enemyStates.has(unit.stateId) && unit.cell !== null).map((unit) => unit.cell),
    ...resolveFrontCells(world, world.ownStates, world.enemyStates)
  ];
  const isOwnCell = (cell) => world.ownStates.has(world.holderByCell.get(cell));
  const unitById = new Map(world.armyUnits.map((unit) => [unit.id, unit]));
  const actions = [];
  resolveFreeBlocks(world).filter((block) => block.kind === 'ground')
    .map((block) => ({ block, far: minDistance(world, block.cell, warCells), border: minDistance(world, block.cell, borderCells) }))
    .filter(({ block, far }) => far > params.farKm && block.unitIds.every((id) => isOwnCell(unitById.get(id)?.cell)))
    .sort((left, right) => right.border - left.border || right.far - left.far)
    .forEach(({ block, border }) => {
      if (readiness.ready - block.strength < readiness.target) return;
      readiness.ready -= block.strength;
      const where = Number.isFinite(border) ? `${Math.round(border)} km od granice` : 'daleko od granice';
      actions.push({ kind: 'reserve', groupId: block.id, reason: `Rezervni sastav: ${where}, spremna snaga ostaje iznad cilja` });
    });
  return actions;
}

function planReserveMoves(army, world, params) {
  const byNeighbor = borderCellsByNeighbor(world, friendlyStates(world));
  const borderCells = [...byNeighbor.values()].flatMap((cells) => [...cells]);
  // U doba masovnih vojski više snage čeka u rezervnom sastavu, a kasnije je vojska manja i spremnija (REQ-SW-1533).
  const keepActivePercent = resolvePeriodActivePercent(params.keepActivePercent, army.organization);
  const readiness = resolveActiveTarget(world, [...byNeighbor.keys()], { ...params, keepActivePercent });
  const notes = [
    `Spremna snaga ${formatStrength(readiness.ready)} od ${formatStrength(readiness.total)}, cilj ${formatStrength(readiness.target)}`
    + (readiness.threat ? ` (najjači susjed ${readiness.threat.name}: ${formatStrength(readiness.threat.strength)} spremno).` : '.')
  ];
  const activations = planActivations(army, world, params, borderCells, readiness);
  if (world.sectorDeficit || activations.length) return { actions: activations, notes };
  return { actions: [...activations, ...planReserveEntries(world, params, borderCells, readiness)], notes };
}

export { planReserveMoves };
