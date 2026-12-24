import { requestWarApi } from './simulationWarsApiClient';

// Diplomatija (REQ-SW-370): izmjene vracaju osvjezen pregled diplomatije.
async function fetchDiplomacy(simulationId, { publicOnly = false } = {}) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy${publicOnly ? '?view=public' : ''}`, { fallbackMessage: 'Diplomatija trenutno nije dostupna.' });
}

// Susjedi po opasnosti, saveznici i ugovori koji ističu (REQ-SW-1441).
async function fetchStateThreats(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy/states/${stateId}/threats`, {
    fallbackMessage: 'Procjena susjeda trenutno nije dostupna.'
  });
}

async function fetchStateRelations(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy/states/${stateId}`, {
    fallbackMessage: 'Odnosi države trenutno nisu dostupni.'
  });
}

// Javni podaci moje i tuđe države i istorija njihovog odnosa (REQ-SW-1391).
async function fetchStateComparison(simulationId, stateId, otherStateId) {
  return requestWarApi(`/simulations/${simulationId}/diplomacy/states/${stateId}/compare/${otherStateId}`, {
    fallbackMessage: 'Poređenje država trenutno nije dostupno.'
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
    fallbackMessage: 'Odgovor na ponudu nije sačuvan.'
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
    fallbackMessage: 'Odgovor na ujedinjenje nije sačuvan.'
  });
}

export { answerDiplomacyOffer, answerUnificationOffer, cancelDiplomacyTreaty, fetchDiplomacy, fetchStateComparison, fetchStateRelations, fetchStateThreats, sendDiplomacyOffer, sendUnificationOffer };
