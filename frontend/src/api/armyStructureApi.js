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

function normalizeCreateGroupPayload(payload) {
  return {
    name: payload.name?.trim(),
    type: payload.type,
    parentGroupId: payload.parentGroupId ? Number(payload.parentGroupId) : null
  };
}

function normalizeUpdateGroupPayload(payload) {
  return {
    name: payload.name?.trim(),
    parentGroupId: payload.parentGroupId ? Number(payload.parentGroupId) : null
  };
}

function normalizeWeaponStackPayload(payload) {
  const holdingDistribution = Array.isArray(payload.holdingDistribution)
    ? payload.holdingDistribution.map((item) => ({
        groupId: Number(item.groupId),
        quantity: Number(item.quantity)
      }))
    : undefined;

  return {
    groupId: payload.groupId ? Number(payload.groupId) : null,
    quantity: Number(payload.quantity),
    modernizationLevel: Number(payload.modernizationLevel ?? 0),
    marketWeaponId: Number(payload.marketWeaponId),
    ...(holdingDistribution ? { holdingDistribution } : {})
  };
}

function normalizeGroupConversionPayload(payload) {
  if (payload.targetType !== 'holding') {
    return { targetType: 'unit' };
  }

  return {
    targetType: 'holding',
    units: (payload.units ?? []).map((unit) => ({
      name: unit.name?.trim(),
      stacks: (unit.stacks ?? [])
        .map((allocation) => ({
          stackId: Number(allocation.stackId),
          quantity: Number(allocation.quantity)
        }))
        .filter((allocation) => Number.isInteger(allocation.quantity) && allocation.quantity > 0)
    }))
  };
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

export async function deleteSimulationArmyGroup(simulationId, armyId, groupId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}`, {
    method: 'DELETE'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom brisanja grupe.');
}

export async function createSimulationArmyWeaponStack(simulationId, armyId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/weapon-stacks`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeWeaponStackPayload(payload))
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom kupovine naoruzanja.');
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
