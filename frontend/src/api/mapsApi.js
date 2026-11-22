// Katalog mapa (REQ-SW-578): GET /api/maps i GET /api/maps/:mapId; moje mape (REQ-SW-585).
const runtimeHost = globalThis.location?.hostname ?? 'localhost';
const API_BASE_URL = import.meta.env.VITE_API_URL ?? `http://${runtimeHost}:3001/api`;

async function readData(response) {
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.message ?? 'Katalog mapa nije dostupan.');
  return body.data;
}

async function fetchMapCatalog() {
  return readData(await fetch(`${API_BASE_URL}/maps`));
}

async function fetchMapTemplate(mapId) {
  return readData(await fetch(`${API_BASE_URL}/maps/${encodeURIComponent(mapId)}`));
}


// Nova igra iz mape kataloga (REQ-SW-579): { name, startYear, mode, mapTemplateId, players, stateControl }.
async function createSimulationFromMap(payload) {
  return readData(await fetch(`${API_BASE_URL}/simulations`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }));
}

// Moje mape iz editora (REQ-SW-585): nova mapa (POST) ili izmjena (PUT); ugradjene vracaju 403.
async function saveMap(mapId, payload) {
  const url = mapId ? `${API_BASE_URL}/maps/${encodeURIComponent(mapId)}` : `${API_BASE_URL}/maps`;
  return readData(await fetch(url, {
    method: mapId ? 'PUT' : 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload)
  }));
}

async function deleteMap(mapId) {
  return readData(await fetch(`${API_BASE_URL}/maps/${encodeURIComponent(mapId)}`, { method: 'DELETE' }));
}

async function duplicateMap(mapId) {
  return readData(await fetch(`${API_BASE_URL}/maps/${encodeURIComponent(mapId)}/duplicate`, { method: 'POST' }));
}

export { createSimulationFromMap, deleteMap, duplicateMap, fetchMapCatalog, fetchMapTemplate, saveMap };
