import {
  normalizeArmyPayload,
  normalizeCreateSimulationPayload,
  normalizeMarketWeaponPayload,
  normalizeSimulationStatePayload,
  normalizeSimulationStateUpdatePayload,
  normalizeStateBudgetTransferPayload
} from './simulationPayloads';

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

    throw new Error(responseBody?.message ?? `${fallbackMessage} (HTTP ${response.status})`);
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

  return parseApiResponse(response, 'Doslo je do greske prilikom cuvanja simulacije.');
}

export async function fetchSimulations() {
  const response = await fetch(`${API_BASE_URL}/simulations`);
  return parseApiResponse(response, 'Lista simulacija trenutno nije dostupna.');
}

export async function deleteSimulation(simulationId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}`, {
    method: 'DELETE'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom brisanja simulacije.', {
    missingEndpointHint:
      'Endpoint za brisanje simulacije nije dostupan (404). Proveri da li je backend restartovan na najnovijoj verziji.'
  });
}

export async function fetchSimulationById(simulationId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}`);
  return parseApiResponse(response, 'Trazeni podaci simulacije nisu dostupni.');
}
export async function createSimulationState(simulationId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/states`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeSimulationStatePayload(payload))
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom kreiranja drzave.', {
    missingEndpointHint:
      'Endpoint za kreiranje drzave nije dostupan (404). Proveri da li je backend restartovan na najnovijoj verziji.'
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

  return parseApiResponse(response, 'Doslo je do greske prilikom izmene drzave.', {
    missingEndpointHint:
      'Endpoint za izmenu drzave nije dostupan (404). Proveri da li je backend restartovan na najnovijoj verziji.'
  });
}
export async function deleteSimulationState(simulationId, stateId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/states/${stateId}`, {
    method: 'DELETE'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom brisanja drzave.', {
    missingEndpointHint:
      'Endpoint za brisanje drzave nije dostupan (404). Proveri da li je backend restartovan na najnovijoj verziji.'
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

  return parseApiResponse(response, 'Doslo je do greske prilikom transfera budzeta izmedju drzava.', {
    missingEndpointHint:
      'Endpoint za transfere budzeta nije dostupan (404). Proveri da li je backend restartovan na najnovijoj verziji.'
  });
}
export async function createSimulationMarketWeapon(simulationId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/market-weapons`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(normalizeMarketWeaponPayload(payload))
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom kreiranja naoruzanja.', {
    missingEndpointHint:
      'Endpoint za vojni market nije dostupan (404). Proveri da li je backend restartovan na najnovijoj verziji.'
  });
}
export async function withdrawSimulationMarketWeapon(simulationId, marketWeaponId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/market-weapons/${marketWeaponId}/withdraw`, {
    method: 'PATCH'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom povlacenja naoruzanja sa marketa.', {
    missingEndpointHint:
      'Endpoint za povlacenje naoruzanja sa marketa nije dostupan (404). Proveri da li je backend restartovan na najnovijoj verziji.'
  });
}
export async function updateSimulationMarketBot(simulationId, isEnabled) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/market-bot`, {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ isEnabled })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom promene stanja AI market bota.', {
    missingEndpointHint:
      'Endpoint za AI market bot nije dostupan (404). Proveri da li je backend restartovan na najnovijoj verziji.'
  });
}
export async function refreshSimulationMarketBot(simulationId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/market-bot/refresh`, {
    method: 'POST'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom rebalansiranja ponude AI market bota.', {
    missingEndpointHint:
      'Endpoint za rebalansiranje ponude AI market bota nije dostupan (404). Proveri da li je backend restartovan na najnovijoj verziji.'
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

  return parseApiResponse(response, 'Doslo je do greske prilikom kreiranja vojske.');
}
export async function fetchSimulationArmyById(simulationId, armyId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}`);
  return parseApiResponse(response, 'Trazeni podaci vojske nisu dostupni.');
}
export async function deleteSimulationArmy(simulationId, armyId) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}`, {
    method: 'DELETE'
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom brisanja vojske.', {
    missingEndpointHint:
      'Endpoint za brisanje vojske nije dostupan (404). Proveri da li je backend restartovan na najnovijoj verziji.'
  });
}
