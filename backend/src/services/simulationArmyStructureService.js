import { WEAPON_CATEGORY_ORDER } from '../../../shared/weapons/unitFormationPolicy.js';
import { presentChangedArmy } from '../repositories/simulationArmyViewScope.js';
import { requestUnitFormation, resolveExileFormation } from './exile/unitFormationApprovalService.js';
import { resolveMobilizationCell } from '../repositories/movement/mobilizationCityRepository.js';
import { refillSimulationArmyGroup } from '../repositories/simulationArmyRefillRepository.js';
import { upgradeSimulationArmyGroupFromReserve } from '../repositories/simulationArmyReserveUpgradeRepository.js';
import {
  createSimulationArmyGroup,
  createSimulationArmyGroupsBulk,
  deleteSimulationArmyGroup,
  updateSimulationArmyGroup
} from '../repositories/simulationArmyStructureGroupRepository.js';
import { disbandSimulationArmyUnit } from '../repositories/simulationArmyGroupDisbandRepository.js';
import { convertSimulationArmyGroupType } from '../repositories/simulationArmyStructureGroupConversionRepository.js';
import { ensureEngagedGroupStaysActive, setSimulationArmyGroupFormation } from '../repositories/simulationArmyFormationRepository.js';
import { normalizeConvertArmyGroupPayload } from './simulationArmyGroupConversionValidation.js';
import { ensureGroupIdentityNotEngaged } from '../repositories/simulationBattleLockRepository.js';
import { findActiveGroupEngagement } from '../repositories/simulationBattleEngagementConversionRepository.js';
import {
  modernizeSimulationArmyWeaponStack,
  retireSimulationArmyWeaponStack,
  transferSimulationArmyWeaponStack
} from '../repositories/simulationArmyStructureWeaponRepository.js';
import {
  normalizeCreateArmyGroupPayload,
  normalizeModernizeWeaponStackPayload,
  normalizeRetireWeaponStackPayload,
  normalizeTransferWeaponStackPayload,
  normalizeUpdateArmyGroupPayload,
  parsePositiveInteger
} from './simulationArmyStructureValidation.js';

async function createSimulationArmyGroupRecord(simulationIdValue, armyIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const normalizedPayload = normalizeCreateArmyGroupPayload(payload);
  // Izabrani grad mobilizacije provjerava se prije svega ostalog (REQ-SW-942).
  const mapCell = await resolveMobilizationCell(simulationId, armyId, normalizedPayload.cityId);
  // Vlada u egzilu: jedinicu formira tek maticna drzava odobrenjem zahtjeva (REQ-SW-831).
  const exile = normalizedPayload.type === 'unit' ? await resolveExileFormation(simulationId, armyId) : null;
  if (exile) {
    const formationRequest = await requestUnitFormation(simulationId, armyId, exile, normalizedPayload);
    return { ...(await presentChangedArmy(simulationId, armyId)), formationRequest };
  }

  return createSimulationArmyGroup(simulationId, armyId, { ...normalizedPayload, mapCell });
}

const MAX_BULK_GROUPS = 20;

// Sablon jedinice (isti oblik kao pojedinacno kreiranje) + broj komada; naziv po sablonu daje redne brojeve (REQ-SW-890).
function normalizeBulkCreatePayload(payload) {
  if (!payload || typeof payload !== 'object') {
    throw new Error('Podaci grupe su neispravni.');
  }
  const count = Number(payload.count);
  if (!Number.isInteger(count) || count < 1 || count > MAX_BULK_GROUPS) {
    throw new Error(`Broj jedinica mora biti cijeli broj od 1 do ${MAX_BULK_GROUPS}.`);
  }
  const template = normalizeCreateArmyGroupPayload({ ...payload, type: 'unit', branchKind: undefined, name: '', nameIsAuto: true });
  return { count, template };
}

async function createSimulationArmyGroupsBulkRecord(simulationIdValue, armyIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const { count, template } = normalizeBulkCreatePayload(payload);
  if (await resolveExileFormation(simulationId, armyId)) {
    throw new Error('Vlada u egzilu formira jedinice pojedinačno, uz odobrenje matične države.');
  }

  const mapCell = await resolveMobilizationCell(simulationId, armyId, template.cityId);
  return createSimulationArmyGroupsBulk(simulationId, armyId, Array.from({ length: count }, () => ({ ...template, mapCell })));
}

async function updateSimulationArmyGroupRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  const normalizedPayload = normalizeUpdateArmyGroupPayload(payload);

  await ensureEngagedGroupStaysActive(simulationId, armyId, groupId, normalizedPayload.parentGroupId);
  return updateSimulationArmyGroup(simulationId, armyId, groupId, normalizedPayload);
}

// Angazovana jedinica sme postati holding: bitku nastavljaju njene nove jedinice (REQ-SW-132).
async function ensureConversionAllowedDuringBattle(groupId, payload) {
  const engagement = payload.targetType === 'holding' ? await findActiveGroupEngagement(groupId) : null;

  if (!engagement) {
    await ensureGroupIdentityNotEngaged(groupId);
    return;
  }

  if (payload.units.length === 0) {
    throw new Error(
      `Jedinica je angažovana u bitci "${engagement.battle_name}": pri pretvaranju u holding mora dobiti bar jednu novu jedinicu koja nastavlja borbu.`
    );
  }
}

async function convertSimulationArmyGroupTypeRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  const normalizedPayload = normalizeConvertArmyGroupPayload(payload);

  await ensureConversionAllowedDuringBattle(groupId, normalizedPayload);

  return convertSimulationArmyGroupType(simulationId, armyId, groupId, normalizedPayload);
}

async function deleteSimulationArmyGroupRecord(simulationIdValue, armyIdValue, groupIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');

  await ensureGroupIdentityNotEngaged(groupId);

  return deleteSimulationArmyGroup(simulationId, armyId, groupId);
}

async function disbandSimulationArmyUnitRecord(simulationIdValue, armyIdValue, groupIdValue) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  return disbandSimulationArmyUnit(simulationId, armyId, groupId);
}

async function transferSimulationArmyWeaponStackRecord(simulationIdValue, armyIdValue, stackIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const stackId = parsePositiveInteger(stackIdValue, 'ID stack-a');
  const normalizedPayload = normalizeTransferWeaponStackPayload(payload);

  return transferSimulationArmyWeaponStack(simulationId, armyId, stackId, normalizedPayload);
}

async function retireSimulationArmyWeaponStackRecord(simulationIdValue, armyIdValue, stackIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const stackId = parsePositiveInteger(stackIdValue, 'ID stack-a');
  const normalizedPayload = normalizeRetireWeaponStackPayload(payload);

  return retireSimulationArmyWeaponStack(simulationId, armyId, stackId, normalizedPayload);
}

async function modernizeSimulationArmyWeaponStackRecord(simulationIdValue, armyIdValue, stackIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const stackId = parsePositiveInteger(stackIdValue, 'ID stack-a');
  const normalizedPayload = normalizeModernizeWeaponStackPayload(payload);

  return modernizeSimulationArmyWeaponStack(simulationId, armyId, stackId, normalizedPayload);
}

async function setSimulationArmyGroupFormationRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  return setSimulationArmyGroupFormation(simulationId, armyId, groupId, { action: String(payload?.action ?? '') });
}

function parseOptionalCategory(payload) {
  const category = payload?.category ?? null;
  if (category !== null && !WEAPON_CATEGORY_ORDER.includes(category)) throw new Error('Kategorija naoružanja je neispravna.');
  return category;
}

async function refillSimulationArmyGroupRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  return refillSimulationArmyGroup(simulationId, armyId, groupId, parseOptionalCategory(payload));
}

async function upgradeSimulationArmyGroupRecord(simulationIdValue, armyIdValue, groupIdValue, payload) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  const armyId = parsePositiveInteger(armyIdValue, 'ID vojske');
  const groupId = parsePositiveInteger(groupIdValue, 'ID grupe');
  return upgradeSimulationArmyGroupFromReserve(simulationId, armyId, groupId, parseOptionalCategory(payload));
}

export {
  convertSimulationArmyGroupTypeRecord,
  disbandSimulationArmyUnitRecord,
  refillSimulationArmyGroupRecord,
  setSimulationArmyGroupFormationRecord,
  createSimulationArmyGroupRecord,
  createSimulationArmyGroupsBulkRecord,
  deleteSimulationArmyGroupRecord,
  modernizeSimulationArmyWeaponStackRecord,
  retireSimulationArmyWeaponStackRecord,
  transferSimulationArmyWeaponStackRecord,
  updateSimulationArmyGroupRecord,
  upgradeSimulationArmyGroupRecord
};
