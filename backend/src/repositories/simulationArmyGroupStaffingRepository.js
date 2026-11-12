import { run } from '../config/database.js';
import { ARMY_ZONE } from '../../../shared/weapons/armyReserveGroups.js';
import {
  PERSONNEL_LIMITS,
  isUnitType,
  isValidPersonnel,
  resolveDefaultPersonnel
} from '../../../shared/weapons/unitFormationPolicy.js';
import { changeStatePersonnel, findArmyStateId } from './simulationArmyPersonnelRepository.js';
import { sendGroupExcessToReserve } from './simulationArmyExcessRepository.js';

// Ljudstvo jedinice (REQ-SW-317): van zone Rezerve tip i 50-1.500 ljudi, u zoni Rezerve bez ljudi.
function staffingError() {
  return new Error(`Jedinica van Rezerve mora imati tip i ${PERSONNEL_LIMITS.min}-${PERSONNEL_LIMITS.max.toLocaleString('sr-RS')} ljudi.`);
}

function resolveTargetStaffing(current, payload, zone) {
  const unitType = payload.unitType ?? current.unitType ?? null;
  if (zone.zone === ARMY_ZONE.RESERVE) {
    const personnel = payload.personnel ?? current.personnel;
    if (personnel > 0) throw new Error('Jedinica sa ljudima ne moze u zonu Rezerve; prvo postavite 0 ljudi.');
    return { unitType: isUnitType(unitType) ? unitType : null, personnel: 0 };
  }
  if (!isUnitType(unitType)) throw staffingError();
  // Jedinica koju je bitka svela ispod minimuma zadrzava ljude dok ih korisnik ne promijeni.
  if (payload.personnel === undefined && current.personnel > 0) return { unitType, personnel: current.personnel };
  const personnel = payload.personnel ?? resolveDefaultPersonnel(unitType);
  if (!isValidPersonnel(personnel)) throw staffingError();
  return { unitType, personnel };
}

// Nova jedinica: podrazumijevana velicina tipa; vojnici se odmah regrutuju (poziva se u transakciji).
async function recruitForNewUnit(simulationId, armyId, payload, zone) {
  const staffing = resolveTargetStaffing({ unitType: payload.unitType ?? 'infantry', personnel: 0 }, payload, zone);
  await changeStatePersonnel(simulationId, await findArmyStateId(simulationId, armyId), staffing.personnel);
  return { ...staffing, autoRefill: payload.autoRefill ? 1 : 0 };
}

// Izmjena jedinice: regrutacija/demobilizacija razlike, zatim visak naoruzanja u Rezervu (poziva se u transakciji).
async function applyUnitStaffingUpdate(simulationId, armyId, groupRow, payload, zone) {
  if (groupRow.group_type !== 'unit') return;
  if (Number(groupRow.is_default) === 1 && Number(payload.personnel ?? 0) > 0) {
    throw new Error('Grupa "Rezerva" nema ljude.');
  }
  const current = { unitType: groupRow.unit_type, personnel: Number(groupRow.personnel ?? 0) };
  const target = resolveTargetStaffing(current, payload, zone);
  const autoRefill = payload.autoRefill === undefined ? Number(groupRow.auto_refill ?? 0) : (payload.autoRefill ? 1 : 0);
  await changeStatePersonnel(simulationId, await findArmyStateId(simulationId, armyId), target.personnel - current.personnel);
  await run(
    'UPDATE simulation_army_groups SET unit_type = ?, personnel = ?, auto_refill = ? WHERE id = ?;',
    [target.unitType, target.personnel, autoRefill, groupRow.id]
  );
  await sendGroupExcessToReserve(simulationId, armyId, Number(groupRow.id));
}

// Brisanje jedinice ili vojske prvo demobilise ljude (poziva se u transakciji).
async function demobilizeGroupPersonnel(simulationId, armyId, groupRows) {
  const total = groupRows.reduce((sum, row) => sum + Math.max(0, Number(row.personnel ?? 0)), 0);
  if (total <= 0) return;
  await changeStatePersonnel(simulationId, await findArmyStateId(simulationId, armyId), -total);
  const ids = groupRows.map((row) => Number(row.id));
  await run(`UPDATE simulation_army_groups SET personnel = 0 WHERE id IN (${ids.map(() => '?').join(', ')});`, ids);
}

export { applyUnitStaffingUpdate, demobilizeGroupPersonnel, recruitForNewUnit, resolveTargetStaffing };
