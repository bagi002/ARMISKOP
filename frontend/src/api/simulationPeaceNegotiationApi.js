import { requestWarApi } from './simulationWarsApiClient';

// Pregovori o miru (REQ-SW-609): lista po ratu i radnje igraca nad tekucom rundom.
function negotiationsPath(simulationId, warId) {
  return `/simulations/${simulationId}/wars/${warId}/peace-negotiations`;
}

async function fetchPeaceNegotiations(simulationId, warId) {
  return requestWarApi(negotiationsPath(simulationId, warId), { fallbackMessage: 'Pregovori o miru trenutno nisu dostupni.' });
}

// action: accept | reject | withdraw | counter (counter nosi nove uslove u body).
async function answerPeaceNegotiation(simulationId, warId, negotiationId, action, body = null) {
  return requestWarApi(`${negotiationsPath(simulationId, warId)}/${negotiationId}/${action}`, {
    method: 'POST',
    body: body ? { body } : {},
    fallbackMessage: 'Odgovor na ponudu mira nije sacuvan.'
  });
}

async function proposeUprisingMediation(simulationId, warId) {
  return requestWarApi(`/simulations/${simulationId}/wars/${warId}/uprising-mediation`, {
    method: 'POST',
    body: {},
    fallbackMessage: 'Ponuda posredovanja nije sačuvana.'
  });
}

export { answerPeaceNegotiation, fetchPeaceNegotiations, proposeUprisingMediation };
