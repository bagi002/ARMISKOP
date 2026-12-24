import { requestWarApi } from './simulationWarsApiClient';

// Naredjenja jedinicama i bazni grad vojske (REQ-SW-347, REQ-SW-352); odgovor naredjenja su jedinice mape.
async function issueUnitOrder(simulationId, armyId, groupId, order) {
  return requestWarApi(`/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/order`, {
    method: 'POST',
    body: order,
    fallbackMessage: 'Naređenje nije prihvaćeno.'
  });
}

// Trajanje puta do cilja prije klika (REQ-SW-1436): isti obračun kao naređenje, bez upisa.
async function previewUnitOrder(simulationId, armyId, groupId, { patrolCells, ...order }, { signal } = {}) {
  const query = new URLSearchParams({ ...order, ...(patrolCells ? { patrolCells: patrolCells.join(',') } : {}) });
  return requestWarApi(`/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/order-preview?${query}`, {
    signal,
    fallbackMessage: 'Trajanje puta nije izračunato.'
  });
}

async function cancelUnitOrder(simulationId, armyId, groupId) {
  return requestWarApi(`/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/order`, {
    method: 'DELETE',
    fallbackMessage: 'Naređenje nije otkazano.'
  });
}

async function updateArmyBaseCity(simulationId, armyId, cityId) {
  return requestWarApi(`/simulations/${simulationId}/armies/${armyId}/base-city`, {
    method: 'PATCH',
    body: { cityId },
    fallbackMessage: 'Bazni grad nije promijenjen.'
  });
}

export { cancelUnitOrder, issueUnitOrder, previewUnitOrder, updateArmyBaseCity };
