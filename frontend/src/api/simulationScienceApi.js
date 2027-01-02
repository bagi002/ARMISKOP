import { requestWarApi } from './simulationWarsApiClient';
import { payerField } from './investmentPayer';

const cityPath = (simulationId, cityId) => `/simulations/${simulationId}/cities/${cityId}`;

async function buildScienceCenter(simulationId, cityId, universityId, payer) {
  return requestWarApi(`${cityPath(simulationId, cityId)}/universities/${universityId}/science-center`, {
    method: 'POST', body: { payer: payerField(payer) }, fallbackMessage: 'Naučni centar nije izgrađen.'
  });
}

async function investInScienceCenter(simulationId, cityId, centerId, points, payer) {
  return requestWarApi(`${cityPath(simulationId, cityId)}/science-centers/${centerId}/invest`, {
    method: 'POST', body: { points, payer: payerField(payer) }, fallbackMessage: 'Ulaganje u naučni centar nije uspjelo.'
  });
}

async function setScienceCenterBranch(simulationId, cityId, centerId, branch, payer) {
  return requestWarApi(`${cityPath(simulationId, cityId)}/science-centers/${centerId}`, {
    method: 'PATCH', body: { branch, payer: payerField(payer) }, fallbackMessage: 'Grana nije promijenjena.'
  });
}

async function fetchStateScience(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/science`, { fallbackMessage: 'Nauka države trenutno nije dostupna.' });
}

export { buildScienceCenter, fetchStateScience, investInScienceCenter, setScienceCenterBranch };
