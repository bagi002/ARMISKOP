import { requestWarApi } from './simulationWarsApiClient';

async function fetchLatestChronicle(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/chronicle/editions/latest`, {
    fallbackMessage: 'Hronika trenutno nije dostupna.'
  });
}

async function fetchChronicleEdition(simulationId, turnNumber) {
  return requestWarApi(`/simulations/${simulationId}/chronicle/editions/${turnNumber}`, {
    fallbackMessage: 'Izdanje hronike nije dostupno.'
  });
}

async function fetchChronicleArchive(simulationId, filters = {}) {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== '' && value !== null && value !== undefined) params.set(key, String(value));
  });
  const query = params.toString();
  return requestWarApi(`/simulations/${simulationId}/chronicle/editions${query ? `?${query}` : ''}`, {
    fallbackMessage: 'Arhiva hronike nije dostupna.'
  });
}

export { fetchChronicleArchive, fetchChronicleEdition, fetchLatestChronicle };
