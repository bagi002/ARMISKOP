import {
  PERSONNEL_LIMITS,
  UNIT_TYPES,
  isValidPersonnel,
  resolveDefaultPersonnel
} from '../../../shared/weapons/unitFormationPolicy.js';

const DEFAULT_UNIT_TYPE = 'infantry';
const UNIT_TYPE_SHORT = Object.fromEntries(UNIT_TYPES.map((type) => [type.key, type.short]));

// Nacrt ljudstva jedinice za editor (REQ-SW-325); postojeca jedinica zadrzava svoj tip i ljude.
function createUnitStaffingDraft(group) {
  const unitType = group?.unitType ?? DEFAULT_UNIT_TYPE;
  const personnel = Number(group?.personnel ?? 0) > 0 ? group.personnel : resolveDefaultPersonnel(unitType);
  return {
    unitType,
    personnel: String(personnel),
    autoRefill: Boolean(group?.autoRefill),
    personnelTouched: Number(group?.personnel ?? 0) > 0,
    originalPersonnel: Number(group?.personnel ?? 0)
  };
}

function resolveUnitStaffingPayload(staffing, isReserveZone) {
  if (isReserveZone) return { personnel: 0, autoRefill: staffing.autoRefill };
  // Nepromijenjen broj se ne salje: jedinica koju je bitka svela ispod minimuma ostaje izmjenjiva.
  const isUnchanged = staffing.originalPersonnel > 0 && Number(staffing.personnel) === staffing.originalPersonnel;
  return {
    unitType: staffing.unitType,
    ...(isUnchanged ? {} : { personnel: staffing.personnel }),
    autoRefill: staffing.autoRefill
  };
}

function validateUnitStaffing(staffing, label = 'Jedinica') {
  if (isValidPersonnel(staffing.personnel)) return '';
  return `${label} mora imati ${PERSONNEL_LIMITS.min}-${PERSONNEL_LIMITS.max.toLocaleString('sr-RS')} ljudi.`;
}

function formatPersonnel(value) {
  return `${Number(value ?? 0).toLocaleString('sr-RS')} ljudi`;
}

// Kratka oznaka za stablo: "PJ · 600 ljudi"; holding prikazuje izvedeni tip i zbir ljudi.
function resolveStaffingBadge(group) {
  const personnel = Number(group?.totalPersonnel ?? group?.personnel ?? 0);
  const type = group?.effectiveUnitType;
  if (!type && personnel <= 0) return '';
  const short = type === 'mixed' ? 'MJ' : UNIT_TYPE_SHORT[type] ?? '';
  return [short, personnel > 0 ? formatPersonnel(personnel) : ''].filter(Boolean).join(' · ');
}

export {
  DEFAULT_UNIT_TYPE,
  createUnitStaffingDraft,
  formatPersonnel,
  resolveStaffingBadge,
  resolveUnitStaffingPayload,
  validateUnitStaffing
};
