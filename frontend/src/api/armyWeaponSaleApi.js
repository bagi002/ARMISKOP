const runtimeHost = globalThis.location?.hostname ?? 'localhost';
const runtimeApiUrl = `http://${runtimeHost}:3001/api`;
const API_BASE_URL = import.meta.env.VITE_API_URL ?? runtimeApiUrl;

function normalizeSalePayload(payload) {
  if (payload.buyerType === 'third_party') {
    return { buyerType: 'third_party', quantity: Number(payload.quantity) };
  }

  return {
    buyerType: 'state',
    quantity: Number(payload.quantity),
    factorPercent: Number(payload.factorPercent),
    buyerArmyId: Number(payload.buyerArmyId),
    buyerGroupId: payload.buyerGroupId ? Number(payload.buyerGroupId) : null
  };
}

export async function sellSimulationArmyWeaponStack(simulationId, armyId, stackId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}/weapon-stacks/${stackId}/sell`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(normalizeSalePayload(payload))
  });
  const responseText = await response.text();
  let responseBody = null;

  try {
    responseBody = responseText ? JSON.parse(responseText) : null;
  } catch (_error) {
    responseBody = null;
  }

  if (!response.ok) {
    throw new Error(responseBody?.message ?? `Došlo je do greške prilikom prodaje naoružanja. (HTTP ${response.status})`);
  }

  return responseBody?.data;
}
