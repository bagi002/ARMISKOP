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

function armyUrl(simulationId, armyId, suffix = '') {
  return `${API_BASE_URL}/simulations/${simulationId}/armies/${armyId}${suffix}`;
}

async function postArmyAction(url, fallbackMessage, body) {
  const response = await fetch(url, {
    method: 'POST',
    ...(body === undefined ? {} : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
  });
  return parseApiResponse(response, fallbackMessage);
}

export { API_BASE_URL, armyUrl, parseApiResponse, postArmyAction };
