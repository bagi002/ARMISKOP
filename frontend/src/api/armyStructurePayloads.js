// Ljudstvo jedinice (REQ-SW-317): prazno polje znaci "bez promjene" i ne salje se.
function pickStaffing(payload) {
  const staffing = {};
  if (payload.unitType) staffing.unitType = payload.unitType;
  if (payload.personnel !== undefined && payload.personnel !== null && payload.personnel !== '') {
    staffing.personnel = Number(payload.personnel);
  }
  if (typeof payload.autoRefill === 'boolean') staffing.autoRefill = payload.autoRefill;
  return staffing;
}

// Naziv po sablonu (REQ-SW-329): nameIsAuto se salje samo kada je poznat.
function pickNaming(payload) {
  return typeof payload.nameIsAuto === 'boolean' ? { nameIsAuto: payload.nameIsAuto } : {};
}

// Vid vojske (REQ-SW-470): '' znaci obicna grupa; bez polja se vid ne mijenja.
function pickBranch(payload) {
  if (payload.branchKind === undefined) return {};
  return { branchKind: payload.branchKind || null };
}

// Rang jedinice pri kreiranju (Issue #364).
function pickEliteLevel(payload) {
  return payload.eliteLevel === undefined || payload.eliteLevel === '' ? {} : { eliteLevel: Number(payload.eliteLevel) };
}

// Grad mobilizacije (REQ-SW-942): bez izbora jedinica nastaje u baznom gradu vojske.
function pickMobilizationCity(payload) {
  return payload.cityId ? { cityId: Number(payload.cityId) } : {};
}

function normalizeCreateGroupPayload(payload) {
  return {
    name: payload.name?.trim(),
    ...pickNaming(payload),
    ...pickBranch(payload),
    type: payload.type,
    parentGroupId: payload.parentGroupId ? Number(payload.parentGroupId) : null,
    ...(payload.type === 'unit' ? { ...pickStaffing(payload), ...pickEliteLevel(payload), ...pickMobilizationCity(payload) } : {})
  };
}

function normalizeUpdateGroupPayload(payload) {
  return {
    name: payload.name?.trim(),
    ...pickNaming(payload),
    ...pickBranch(payload),
    parentGroupId: payload.parentGroupId ? Number(payload.parentGroupId) : null,
    ...pickStaffing(payload)
  };
}

function normalizeGroupConversionPayload(payload) {
  if (payload.targetType !== 'holding') {
    return { targetType: 'unit', ...pickStaffing(payload) };
  }

  return {
    targetType: 'holding',
    units: (payload.units ?? []).map((unit) => ({
      name: unit.name?.trim(),
      nameIsAuto: !unit.name?.trim(),
      ...pickStaffing(unit),
      stacks: (unit.stacks ?? [])
        .map((allocation) => ({
          stackId: Number(allocation.stackId),
          quantity: Number(allocation.quantity)
        }))
        .filter((allocation) => Number.isInteger(allocation.quantity) && allocation.quantity > 0)
    }))
  };
}

export { normalizeCreateGroupPayload, normalizeGroupConversionPayload, normalizeUpdateGroupPayload };
