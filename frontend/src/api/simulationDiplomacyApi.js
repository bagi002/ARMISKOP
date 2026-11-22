import { requestWarApi } from './simulationWarsApiClient';

// Diplomatija (REQ-SW-370): izmjene vracaju osvjezen pregled diplomatije.
async function fetchDiplomacy(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy`, { fallbackMessage: 'Diplomatija trenutno nije dostupna.' });
}

async function fetchStateRelations(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy/states/${stateId}`, {
    fallbackMessage: 'Odnosi drzave trenutno nisu dostupni.'
  });
}

async function sendDiplomacyOffer(simulationId, offer) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy/offers`, {
    method: 'POST',
    body: offer,
    fallbackMessage: 'Ponuda nije poslata.'
  });
}

async function answerDiplomacyOffer(simulationId, offerId, answer) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy/offers/${offerId}/${answer}`, {
    method: 'POST',
    body: {},
    fallbackMessage: 'Odgovor na ponudu nije sacuvan.'
  });
}

async function cancelDiplomacyTreaty(simulationId, treatyId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy/treaties/${treatyId}/cancel`, {
    method: 'POST',
    body: { stateId },
    fallbackMessage: 'Raskid saveza nije najavljen.'
  });
}

async function sendUnificationOffer(simulationId, fromStateId, toStateId) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy/unifications`, {
    method: 'POST',
    body: { fromStateId, toStateId },
    fallbackMessage: 'Ponuda ujedinjenja nije poslata.'
  });
}

async function answerUnificationOffer(simulationId, unificationId, answer) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy/unifications/${unificationId}/${answer}`, {
    method: 'POST',
    body: {},
    fallbackMessage: 'Odgovor na ujedinjenje nije sacuvan.'
  });
}

export { answerDiplomacyOffer, answerUnificationOffer, cancelDiplomacyTreaty, fetchDiplomacy, fetchStateRelations, sendDiplomacyOffer, sendUnificationOffer };
