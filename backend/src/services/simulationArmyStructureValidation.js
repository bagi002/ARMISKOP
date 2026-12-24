import { normalizeUnitStaffingPayload } from './simulationArmyStaffingValidation.js';
import { parseBranchKindPayload } from '../models/armyBranchRules.js';
import { DEFAULT_ELITE_LEVEL, MAX_ELITE_LEVEL, isEliteLevel } from '../../../shared/weapons/unitElitePolicy.js';
const supportedArmyGroupTypes = new Set(['holding', 'unit']);

function parsePositiveInteger(value, fieldLabel) {
  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldLabel} mora biti pozitivan cijeli broj.`);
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
    throw new Error(`${fieldLabel} mora sadržati bar jednu stavku.`);
  }

  return holdingDistribution.map((item, index) => {
    if (!item || typeof item !== 'object') {
      throw new Error(`Stavka raspodjele #${index + 1} nije ispravna.`);
    }

    return {
      groupId: parsePositiveInteger(item.groupId, `ID jedinice raspodjele #${index + 1}`),
      quantity: parsePositiveInteger(item.quantity, `Količina raspodjele #${index + 1}`)
    };
  });
}

// Naziv po sablonu (REQ-SW-329): nameIsAuto true dozvoljava prazan naziv, inace je naziv obavezan.
function normalizeGroupNamePayload(payload) {
  const name = payload.name?.trim() ?? '';
  const nameIsAuto = typeof payload.nameIsAuto === 'boolean' ? payload.nameIsAuto : undefined;
  if (!name && nameIsAuto !== true) throw new Error('Naziv grupe je obavezan.');
  return nameIsAuto === undefined ? { name } : { name, nameIsAuto };
}

// Rang jedinice (Issue #364): izostavljen rang znaci podrazumijevani nivo; zadat mora biti ceo broj 1-MAX.
function normalizeCreateEliteLevel(payload) {
  if (payload.type !== 'unit') return {};
  if (payload.eliteLevel === undefined || payload.eliteLevel === null || payload.eliteLevel === '') return { eliteLevel: DEFAULT_ELITE_LEVEL };
  if (!isEliteLevel(payload.eliteLevel)) throw new Error(`Rang jedinice mora biti cijeli broj od ${DEFAULT_ELITE_LEVEL} do ${MAX_ELITE_LEVEL}.`);
  return { eliteLevel: Number(payload.eliteLevel) };
}

function normalizeCreateArmyGroupPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci grupe su neispravni.');
  }

  const naming = normalizeGroupNamePayload(payload);
  const type = payload.type;

  if (!supportedArmyGroupTypes.has(type)) {
    throw new Error('Tip grupe mora biti "holding" ili "unit".');
  }

  return {
    ...naming,
    type,
    parentGroupId: parseOptionalPositiveInteger(payload.parentGroupId, 'ID nadređene grupe'),
    branchKind: parseBranchKindPayload(payload.branchKind) ?? null,
    ...(type === 'unit' ? { cityId: parseOptionalPositiveInteger(payload.cityId, 'Grad mobilizacije') } : {}),
    ...normalizeCreateEliteLevel(payload),
    ...normalizeUnitStaffingPayload(payload)
  };
}

function normalizeUpdateArmyGroupPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci grupe su neispravni.');
  }

  return {
    ...normalizeGroupNamePayload(payload),
    parentGroupId: parseOptionalPositiveInteger(payload.parentGroupId, 'ID nadređene grupe'),
    branchKind: parseBranchKindPayload(payload.branchKind),
    ...normalizeUnitStaffingPayload(payload)
  };
}

function normalizeTransferWeaponStackPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za prebacivanje naoružanja su neispravni.');
  }

  return {
    targetGroupId: parsePositiveInteger(payload.targetGroupId, 'Ciljna grupa'),
    quantity: parsePositiveInteger(payload.quantity, 'Količina za prebacivanje'),
    holdingDistribution: normalizeHoldingDistributionPayload(
      payload.holdingDistribution,
      'Ručna raspodjela za holding'
    )
  };
}

function normalizeRetireWeaponStackPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za povlačenje naoružanja su neispravni.');
  }

  return {
    quantity: parsePositiveInteger(payload.quantity, 'Količina za povlačenje')
  };
}

function normalizeModernizeWeaponStackPayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci za modernizaciju naoružanja su neispravni.');
  }

  const name = payload.name?.trim();

  if (!name) {
    throw new Error('Novi naziv modernizovanog naoružanja je obavezan.');
  }

  return {
    quantity: parsePositiveInteger(payload.quantity, 'Količina za modernizaciju'),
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
