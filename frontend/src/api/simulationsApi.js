const runtimeHost = globalThis.location?.hostname ?? 'localhost';
const runtimeApiUrl = `http://${runtimeHost}:3001/api`;
const API_BASE_URL = import.meta.env.VITE_API_URL ?? runtimeApiUrl;

function normalizeStatePayload(stateDraft) {
  return {
    name: stateDraft.name?.trim(),
    startingBudgetEur: Number(stateDraft.startingBudgetEur),
    territoryKm2: Number(stateDraft.territoryKm2)
  };
}

export async function createSimulation(payload) {
  const normalizedPayload = {
    name: payload.name?.trim(),
    startYear: Number(payload.startYear),
    states: payload.states.map(normalizeStatePayload)
  };

  const response = await fetch(`${API_BASE_URL}/simulations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizedPayload)
  });

  const responseBody = await response.json();

  if (!response.ok) {
    throw new Error(responseBody.message ?? 'Doslo je do greske prilikom cuvanja simulacije.');
  }

  return responseBody.data;
}

export async function fetchSimulations() {
  const response = await fetch(`${API_BASE_URL}/simulations`);
  const responseBody = await response.json();

  if (!response.ok) {
    throw new Error(responseBody.message ?? 'Lista simulacija trenutno nije dostupna.');
  }

  return responseBody.data;
}

export async function fetchSimulationById(simulationId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}`);
  const responseBody = await response.json();

  if (!response.ok) {
    throw new Error(responseBody.message ?? 'Trazeni podaci simulacije nisu dostupni.');
  }

  return responseBody.data;
}
