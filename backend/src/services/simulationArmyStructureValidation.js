const supportedArmyGroupTypes = new Set(['holding', 'unit']);

function parsePositiveInteger(value, fieldLabel) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldLabel} mora biti pozitivan ceo broj.`);
  }

  return parsed;
}

function parseOptionalPositiveInteger(value, fieldLabel) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  return parsePositiveInteger(value, fieldLabel);
}

function normalizeCreateArmyGroupPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci grupe su neispravni.');
  }

  const name = payload.name?.trim();

  if (!name) {
    throw new Error('Naziv grupe je obavezan.');
  }

  const type = payload.type;

  if (!supportedArmyGroupTypes.has(type)) {
    throw new Error('Tip grupe mora biti "holding" ili "unit".');
  }

  return {
    name,
    type,
    parentGroupId: parseOptionalPositiveInteger(payload.parentGroupId, 'ID nadredjene grupe')
  };
}

function normalizeUpdateArmyGroupPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci grupe su neispravni.');
  }

  const name = payload.name?.trim();

  if (!name) {
    throw new Error('Naziv grupe je obavezan.');
  }

  return {
    name,
    parentGroupId: parseOptionalPositiveInteger(payload.parentGroupId, 'ID nadredjene grupe')
  };
}

function normalizeCreateWeaponStackPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci kupovine naoruzanja su neispravni.');
  }

  const marketWeaponId = parsePositiveInteger(payload.marketWeaponId, 'ID market naoruzanja');
  const quantity = parsePositiveInteger(payload.quantity ?? 1, 'Kolicina');
  const groupId = parseOptionalPositiveInteger(payload.groupId, 'ID grupe');
  const modernizationLevel = payload.modernizationLevel === undefined ? 0 : Number(payload.modernizationLevel);

  if (!Number.isInteger(modernizationLevel) || modernizationLevel < 0 || modernizationLevel > 3) {
    throw new Error('Nivo modernizacije mora biti ceo broj u opsegu 0-3.');
  }

  return {
    marketWeaponId,
    quantity,
    groupId,
    modernizationLevel
  };
}

function normalizeTransferWeaponStackPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za prebacivanje naoruzanja su neispravni.');
  }

  return {
    targetGroupId: parsePositiveInteger(payload.targetGroupId, 'Ciljna grupa'),
    quantity: parsePositiveInteger(payload.quantity, 'Kolicina za prebacivanje')
  };
}

function normalizeRetireWeaponStackPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za povlacenje naoruzanja su neispravni.');
  }

  return {
    quantity: parsePositiveInteger(payload.quantity, 'Kolicina za povlacenje')
  };
}

function normalizeModernizeWeaponStackPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za modernizaciju naoruzanja su neispravni.');
  }

  const name = payload.name?.trim();

  if (!name) {
    throw new Error('Novi naziv modernizovanog naoruzanja je obavezan.');
  }

  return {
    quantity: parsePositiveInteger(payload.quantity, 'Kolicina za modernizaciju'),
    name
  };
}

export {
  normalizeCreateArmyGroupPayload,
  normalizeCreateWeaponStackPayload,
  normalizeModernizeWeaponStackPayload,
  normalizeRetireWeaponStackPayload,
  normalizeTransferWeaponStackPayload,
  normalizeUpdateArmyGroupPayload,
  parsePositiveInteger
};
