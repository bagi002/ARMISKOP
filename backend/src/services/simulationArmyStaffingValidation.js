import { isUnitType } from '../../../shared/weapons/unitFormationPolicy.js';

// Polja ljudstva jedinice (REQ-SW-317); undefined znaci "bez promjene". Granice provjerava repozitorijum
// jer zavise od zone Rezerve.
function normalizeUnitStaffingPayload(payload) {
  const staffing = {};

  if (payload.unitType !== undefined && payload.unitType !== null && payload.unitType !== '') {
    if (!isUnitType(payload.unitType)) throw new Error('Tip jedinice nije podržan.');
    staffing.unitType = payload.unitType;
  }

  if (payload.personnel !== undefined && payload.personnel !== null && payload.personnel !== '') {
    const personnel = Number(payload.personnel);
    if (!Number.isInteger(personnel) || personnel < 0) throw new Error('Broj ljudi mora biti nenegativan cijeli broj.');
    staffing.personnel = personnel;
  }

  if (payload.autoRefill !== undefined && payload.autoRefill !== null) {
    staffing.autoRefill = Boolean(payload.autoRefill);
  }

  return staffing;
}

export { normalizeUnitStaffingPayload };
