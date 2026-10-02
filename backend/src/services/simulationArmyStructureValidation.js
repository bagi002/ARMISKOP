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

function normalizeHoldingDistributionPayload(holdingDistribution, fieldLabel) {
  if (holdingDistribution === undefined || holdingDistribution === null) {
    return null;
  }

  if (!Array.isArray(holdingDistribution)) {
    throw new Error(`${fieldLabel} mora biti lista stavki.`);
  }

  if (holdingDistribution.length === 0) {
    throw new Error(`${fieldLabel} mora sadrzati bar jednu stavku.`);
  }

  return holdingDistribution.map((item, index) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Stavka raspodele #${index + 1} nije ispravna.`);
    }

    return {
      groupId: parsePositiveInteger(item.groupId, `ID jedinice raspodele #${index + 1}`),
      quantity: parsePositiveInteger(item.quantity, `Kolicina raspodele #${index + 1}`)
    };
  });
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

function normalizeTransferWeaponStackPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za prebacivanje naoruzanja su neispravni.');
  }

  return {
    targetGroupId: parsePositiveInteger(payload.targetGroupId, 'Ciljna grupa'),
    quantity: parsePositiveInteger(payload.quantity, 'Kolicina za prebacivanje'),
    holdingDistribution: normalizeHoldingDistributionPayload(
      payload.holdingDistribution,
      'Rucna raspodela za holding'
    )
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
  normalizeHoldingDistributionPayload,
  normalizeModernizeWeaponStackPayload,
  normalizeRetireWeaponStackPayload,
  normalizeTransferWeaponStackPayload,
  normalizeUpdateArmyGroupPayload,
  parseOptionalPositiveInteger,
  parsePositiveInteger
};
