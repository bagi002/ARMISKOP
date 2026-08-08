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

function normalizeHoldingDistribution(holdingDistribution) {
  if (!Array.isArray(holdingDistribution) || holdingDistribution.length === 0) {
    return undefined;
  }

  return holdingDistribution.map((item) => ({
    groupId: Number(item.groupId),
    quantity: Number(item.quantity)
  }));
}

export async function transferSimulationArmyWeaponStackToArmy(simulationId, armyId, stackId, payload) {
  const holdingDistribution = normalizeHoldingDistribution(payload.holdingDistribution);
  const response = await fetch(
    `${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/weapon-stacks/${stackId}/transfer-to-army`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        targetArmyId: Number(payload.targetArmyId),
        targetGroupId: Number(payload.targetGroupId),
        quantity: Number(payload.quantity),
        ...(holdingDistribution ? { holdingDistribution } : {})
      })
    }
  );

  return parseApiResponse(response, 'Doslo je do greske prilikom prebacivanja naoruzanja u drugu vojsku.');
}

export async function transferSimulationArmyWeaponStacksToArmy(simulationId, armyId, payload) {
  const holdingDistribution = normalizeHoldingDistribution(payload.holdingDistribution);
  const response = await fetch(
    `${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/weapon-stacks/transfer-to-army`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        targetArmyId: Number(payload.targetArmyId),
        targetGroupId: Number(payload.targetGroupId),
        transfers: payload.transfers.map((transfer) => ({
          stackId: Number(transfer.stackId),
          quantity: Number(transfer.quantity)
        })),
        ...(holdingDistribution ? { holdingDistribution } : {})
      })
    }
  );

  return parseApiResponse(response, 'Doslo je do greske prilikom batch prebacivanja naoruzanja u drugu vojsku.');
}

export async function transferSimulationArmyGroupToArmy(simulationId, armyId, groupId, payload) {
  const response = await fetch(
    `${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/transfer-to-army`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        targetArmyId: Number(payload.targetArmyId),
        targetParentGroupId: payload.targetParentGroupId ? Number(payload.targetParentGroupId) : null
      })
    }
  );

  return parseApiResponse(response, 'Doslo je do greske prilikom prebacivanja grupe u drugu vojsku.');
}
