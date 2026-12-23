import { shareInFlightGet } from './sharedGetRequest';
import { requestWarApi } from './simulationWarsApiClient';

async function fetchLatestChronicle(simulationId) {
  const path = `/simulations/${simulationId}/chronicle/editions/latest`;
  return shareInFlightGet(path, () => requestWarApi(path, {
    fallbackMessage: 'Hronika trenutno nije dostupna.'
  }), { simulationId });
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

async function fetchStateMilestones(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/chronicle/states/${stateId}/milestones`, {
    fallbackMessage: 'Događaji države nisu dostupni.'
  });
}

export { fetchChronicleArchive, fetchChronicleEdition, fetchLatestChronicle, fetchStateMilestones };
