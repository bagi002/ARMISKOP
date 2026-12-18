import {
  normalizeCreateGroupPayload,
  normalizeGroupConversionPayload,
  normalizeUpdateGroupPayload
} from './armyStructurePayloads';

const runtimeHost = globalThis.location?.hostname ?? 'localhost';
const runtimeApiUrl = `http://${runtimeHost}:3001/api`;
const API_BASE_URL = import.meta.env.VITE_API_URL ?? runtimeApiUrl;

async function parseApiResponse(response, fallbackMessage) {
  const responseText = await response.text();
  let responseBody = null;

  try {
    responseBody = responseText ? JSON.parse(responseText) : null;
  } catch (_error) {
    responseBody = null;
  }

  if (!response.ok) {
    throw new Error(responseBody?.message ?? `${fallbackMessage} (HTTP ${response.status})`);
  }

  return responseBody?.data;
}

export async function createSimulationArmyGroup(simulationId, armyId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeCreateGroupPayload(payload))
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom kreiranja grupe.');
}

// Vise jedinica po istom sablonu odjednom (REQ-SW-890).
export async function createSimulationArmyGroupsBulk(simulationId, armyId, payload) {
  const { name: _name, nameIsAuto: _nameIsAuto, ...template } = normalizeCreateGroupPayload({ ...payload, type: 'unit' });
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/bulk`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ ...template, count: Number(payload.count) })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom kreiranja jedinica.');
}

export async function updateSimulationArmyGroup(simulationId, armyId, groupId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeUpdateGroupPayload(payload))
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom izmene grupe.');
}

export async function convertSimulationArmyGroupType(simulationId, armyId, groupId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/convert`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeGroupConversionPayload(payload))
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom promene tipa cvora.');
}

export async function setSimulationArmyGroupFormation(simulationId, armyId, groupId, action) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/formation`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ action })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom promene rezervnog sastava.');
}

// Popuna jedinice ili holdinga iz Rezerve do formacijske tablice (REQ-SW-323).
export async function refillSimulationArmyGroup(simulationId, armyId, groupId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/refill`, {
    method: 'POST'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom popune iz Rezerve.');
}

// Zamjena slabijeg naoruzanja jacim iz Rezerve, po poenu po komadu (REQ-SW-478).
export async function upgradeSimulationArmyGroupFromReserve(simulationId, armyId, groupId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/upgrade-from-reserve`, {
    method: 'POST'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom modernizacije iz Rezerve.');
}

// Elitnost jedinice 1-4 i zamjena slabijeg naoruzanja jacim iz manje elitnih jedinica (REQ-SW-489).
export async function setSimulationArmyGroupEliteLevel(simulationId, armyId, groupId, eliteLevel) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/elite`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ eliteLevel: Number(eliteLevel) })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom promjene elitnosti jedinice.');
}

export async function pullSimulationArmyGroupFromLessElite(simulationId, armyId, groupId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/pull-from-less-elite`, {
    method: 'POST'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom preuzimanja naoruzanja iz manje elitnih jedinica.');
}

// Grupisanje naoruzanja po tipu: sto manje razlicitih tipova po jedinici; bez groupId radi cijela vojska (REQ-SW-895).
export async function consolidateSimulationArmyWeapons(simulationId, armyId, groupId = null) {
  const suffix = groupId === null || groupId === undefined ? '' : `/groups/${groupId}`;
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}${suffix}/consolidate-weapons`, {
    method: 'POST'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom grupisanja naoruzanja po tipu.');
}

// Kompletno presortiranje cijele vojske po elitnosti (REQ-SW-489).
export async function resortSimulationArmyByElite(simulationId, armyId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/resort-by-elite`, { method: 'POST' });

  return parseApiResponse(response, 'Doslo je do greske prilikom presortiranja vojske po elitnosti.');
}

export async function deleteSimulationArmyGroup(simulationId, armyId, groupId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}`, {
    method: 'DELETE'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom brisanja grupe.');
}

export async function disbandSimulationArmyUnit(simulationId, armyId, groupId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/disband`, {
    method: 'POST'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom raspustanja jedinice.');
}

export async function transferSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  const holdingDistribution = Array.isArray(payload.holdingDistribution)
    ? payload.holdingDistribution.map((item) => ({
        groupId: Number(item.groupId),
        quantity: Number(item.quantity)
      }))
    : undefined;

  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/weapon-stacks/${stackId}/transfer`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      targetGroupId: Number(payload.targetGroupId),
      quantity: Number(payload.quantity),
      ...(holdingDistribution ? { holdingDistribution } : {})
    })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom prebacivanja naoruzanja.');
}

export async function modernizeSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/weapon-stacks/${stackId}/modernize`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      quantity: Number(payload.quantity),
      name: payload.name?.trim()
    })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom modernizacije naoruzanja.');
}

export async function fetchSimulationWeaponModernizationPresets(simulationId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/weapon-modernization-presets`);

  return parseApiResponse(response, 'Doslo je do greske prilikom ucitavanja predloga modernizacije.');
}

export async function retireSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/weapon-stacks/${stackId}/retire`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      quantity: Number(payload.quantity)
    })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom povlacenja naoruzanja iz upotrebe.');
}
