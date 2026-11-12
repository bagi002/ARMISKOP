import { requestWarApi } from './simulationWarsApiClient';

// Naredjenja jedinicama i bazni grad vojske (REQ-SW-347, REQ-SW-352); odgovor naredjenja su jedinice mape.
async function issueUnitOrder(simulationId, armyId, groupId, order) {
  return requestWarApi(`/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/order`, {
    method: 'POST',
    body: order,
    fallbackMessage: 'Naredjenje nije prihvaceno.'
  });
}

async function cancelUnitOrder(simulationId, armyId, groupId) {
  return requestWarApi(`/simulations/${simulationId}/armies/${armyId}/groups/${groupId}/order`, {
    method: 'DELETE',
    fallbackMessage: 'Naredjenje nije otkazano.'
  });
}

async function updateArmyBaseCity(simulationId, armyId, cityId) {
  return requestWarApi(`/simulations/${simulationId}/armies/${armyId}/base-city`, {
    method: 'PATCH',
    body: { cityId },
    fallbackMessage: 'Bazni grad nije promijenjen.'
  });
}

export { cancelUnitOrder, issueUnitOrder, updateArmyBaseCity };
