import {
  normalizeCreateGroupPayload,
  normalizeGroupConversionPayload,
  normalizeUpdateGroupPayload
} from './armyStructurePayloads';
import { armyUrl, parseApiResponse, postArmyAction } from './armyApiRequest';

export {
  fetchSimulationWeaponModernizationPresets,
  modernizeSimulationArmyWeaponStack,
  retireSimulationArmyWeaponStack,
  transferSimulationArmyWeaponStack
} from './armyWeaponStackApi';

const groupUrl = (simulationId, armyId, groupId, suffix = '') => armyUrl(simulationId, armyId, `/groups/${groupId}${suffix}`);

export async function createSimulationArmyGroup(simulationId, armyId, payload) {
  return postArmyAction(armyUrl(simulationId, armyId, '/groups'), 'Došlo je do greške prilikom kreiranja grupe.', normalizeCreateGroupPayload(payload));
}

// Vise jedinica po istom sablonu odjednom (REQ-SW-890).
export async function createSimulationArmyGroupsBulk(simulationId, armyId, payload) {
  const { name: _name, nameIsAuto: _nameIsAuto, ...template } = normalizeCreateGroupPayload({ ...payload, type: 'unit' });
  return postArmyAction(armyUrl(simulationId, armyId, '/groups/bulk'), 'Došlo je do greške prilikom kreiranja jedinica.', {
    ...template,
    count: Number(payload.count)
  });
}

export async function updateSimulationArmyGroup(simulationId, armyId, groupId, payload) {
  const response = await fetch(groupUrl(simulationId, armyId, groupId), {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeUpdateGroupPayload(payload))
  });

  return parseApiResponse(response, 'Došlo je do greške prilikom izmjene grupe.');
}

export async function convertSimulationArmyGroupType(simulationId, armyId, groupId, payload) {
  return postArmyAction(groupUrl(simulationId, armyId, groupId, '/convert'), 'Došlo je do greške prilikom promjene tipa čvora.', normalizeGroupConversionPayload(payload));
}

export async function setSimulationArmyGroupFormation(simulationId, armyId, groupId, action) {
  return postArmyAction(groupUrl(simulationId, armyId, groupId, '/formation'), 'Došlo je do greške prilikom promjene rezervnog sastava.', { action });
}

// Popuna jedinice ili holdinga iz Rezerve do formacijske tablice (REQ-SW-323), za sve kategorije ili samo zadatu.
export async function refillSimulationArmyGroup(simulationId, armyId, groupId, category = null) {
  return postArmyAction(groupUrl(simulationId, armyId, groupId, '/refill'), 'Došlo je do greške prilikom popune iz Rezerve.', category ? { category } : undefined);
}

// Zamjena slabijeg naoruzanja jacim iz Rezerve, po poenu po komadu (REQ-SW-478).
export async function upgradeSimulationArmyGroupFromReserve(simulationId, armyId, groupId, category = null) {
  return postArmyAction(groupUrl(simulationId, armyId, groupId, '/upgrade-from-reserve'), 'Došlo je do greške prilikom zamjene iz Rezerve.', category ? { category } : undefined);
}

// Elitnost jedinice 1-4 i zamjena slabijeg naoruzanja jacim iz manje elitnih jedinica (REQ-SW-489).
export async function setSimulationArmyGroupEliteLevel(simulationId, armyId, groupId, eliteLevel) {
  const response = await fetch(groupUrl(simulationId, armyId, groupId, '/elite'), {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eliteLevel: Number(eliteLevel) })
  });

  return parseApiResponse(response, 'Došlo je do greške prilikom promjene elitnosti jedinice.');
}

export async function pullSimulationArmyGroupFromLessElite(simulationId, armyId, groupId) {
  return postArmyAction(groupUrl(simulationId, armyId, groupId, '/pull-from-less-elite'), 'Došlo je do greške prilikom preuzimanja naoružanja iz manje elitnih jedinica.');
}

// Grupisanje naoruzanja po tipu: sto manje razlicitih tipova po jedinici; bez groupId radi cijela vojska (REQ-SW-895).
export async function consolidateSimulationArmyWeapons(simulationId, armyId, groupId = null) {
  const suffix = groupId === null || groupId === undefined ? '' : `/groups/${groupId}`;
  return postArmyAction(armyUrl(simulationId, armyId, `${suffix}/consolidate-weapons`), 'Došlo je do greške prilikom grupisanja naoružanja po tipu.');
}

// Kompletno presortiranje cijele vojske po elitnosti (REQ-SW-489).
export async function resortSimulationArmyByElite(simulationId, armyId) {
  return postArmyAction(armyUrl(simulationId, armyId, '/resort-by-elite'), 'Došlo je do greške prilikom presortiranja vojske po elitnosti.');
}

export async function deleteSimulationArmyGroup(simulationId, armyId, groupId) {
  const response = await fetch(groupUrl(simulationId, armyId, groupId), { method: 'DELETE' });

  return parseApiResponse(response, 'Došlo je do greške prilikom brisanja grupe.');
}

export async function disbandSimulationArmyUnit(simulationId, armyId, groupId) {
  return postArmyAction(groupUrl(simulationId, armyId, groupId, '/disband'), 'Došlo je do greške prilikom raspuštanja jedinice.');
}
