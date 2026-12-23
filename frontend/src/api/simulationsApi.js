import {
  normalizeArmyPayload,
  normalizeCreateSimulationPayload,
  normalizeSimulationStatePayload,
  normalizeSimulationStateUpdatePayload,
  normalizeStateBudgetTransferPayload
} from './simulationPayloads';
import { shareInFlightGet } from './sharedGetRequest';

const runtimeHost = globalThis.location?.hostname ?? 'localhost';
const runtimeApiUrl = `http://${runtimeHost}:3001/api`;
const API_BASE_URL = import.meta.env.VITE_API_URL ?? runtimeApiUrl;

async function parseApiResponse(response, fallbackMessage, options = {}) {
  const responseText = await response.text();
  let responseBody = null;

  try {
    responseBody = responseText ? JSON.parse(responseText) : null;
  } catch (_error) {
    responseBody = null;
  }

  if (!response.ok) {
    if (response.status === 404 && options.missingEndpointHint && !responseBody?.message) {
      throw new Error(options.missingEndpointHint);
    }

    const error = new Error(responseBody?.message ?? `${fallbackMessage} (HTTP ${response.status})`);
    throw Object.assign(error, { status: response.status, code: responseBody?.code });
  }
  return responseBody?.data;
}

export async function createSimulation(payload) {
  const response = await fetch(`${API_BASE_URL}/simulations`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeCreateSimulationPayload(payload))
  });

  return parseApiResponse(response, 'Došlo je do greške prilikom čuvanja simulacije.');
}

export async function fetchSimulations() {
  const response = await fetch(`${API_BASE_URL}/simulations`);
  return parseApiResponse(response, 'Lista simulacija trenutno nije dostupna.');
}

export async function deleteSimulation(simulationId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}`, {
    method: 'DELETE'
  });

  return parseApiResponse(response, 'Došlo je do greške prilikom brisanja simulacije.', {
    missingEndpointHint:
      'Endpoint za brisanje simulacije nije dostupan (404). Provjeri da li je backend restartovan na najnovijoj verziji.'
  });
}

export async function fetchSimulationById(simulationId, { signal } = {}) {
  const url = `${API_BASE_URL}/simulations/${simulationId}`;
  return shareInFlightGet(url, async () => {
    const response = await fetch(url);
    return parseApiResponse(response, 'Traženi podaci simulacije nisu dostupni.');
  }, { simulationId, signal });
}
export async function createSimulationState(simulationId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/states`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeSimulationStatePayload(payload))
  });

  return parseApiResponse(response, 'Došlo je do greške prilikom kreiranja države.', {
    missingEndpointHint:
      'Endpoint za kreiranje države nije dostupan (404). Provjeri da li je backend restartovan na najnovijoj verziji.'
  });
}
export async function updateSimulationState(simulationId, stateId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/states/${stateId}`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeSimulationStateUpdatePayload(payload))
  });

  return parseApiResponse(response, 'Došlo je do greške prilikom izmjene države.', {
    missingEndpointHint:
      'Endpoint za izmjenu države nije dostupan (404). Provjeri da li je backend restartovan na najnovijoj verziji.'
  });
}
export async function deleteSimulationState(simulationId, stateId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/states/${stateId}`, {
    method: 'DELETE'
  });

  return parseApiResponse(response, 'Došlo je do greške prilikom brisanja države.', {
    missingEndpointHint:
      'Endpoint za brisanje države nije dostupan (404). Provjeri da li je backend restartovan na najnovijoj verziji.'
  });
}
export async function createSimulationStateBudgetTransfer(simulationId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/state-budget-transfers`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeStateBudgetTransferPayload(payload))
  });

  return parseApiResponse(response, 'Došlo je do greške prilikom transfera budžeta između država.', {
    missingEndpointHint:
      'Endpoint za transfere budžeta nije dostupan (404). Provjeri da li je backend restartovan na najnovijoj verziji.'
  });
}
export async function createSimulationArmy(simulationId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeArmyPayload(payload))
  });

  return parseApiResponse(response, 'Došlo je do greške prilikom kreiranja vojske.');
}
export async function fetchSimulationArmyById(simulationId, armyId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}`);
  return parseApiResponse(response, 'Traženi podaci vojske nisu dostupni.');
}
export async function deleteSimulationArmy(simulationId, armyId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}`, {
    method: 'DELETE'
  });

  return parseApiResponse(response, 'Došlo je do greške prilikom brisanja vojske.', {
    missingEndpointHint:
      'Endpoint za brisanje vojske nije dostupan (404). Provjeri da li je backend restartovan na najnovijoj verziji.'
  });
}
