import { requestWarApi } from './simulationWarsApiClient';

const base = (simulationId) => `/simulations/${simulationId}/multiplayer`;

function fetchMultiplayerStatus(simulationId) {
  return requestWarApi(`${base(simulationId)}/status`, { fallbackMessage: 'Stanje igraca trenutno nije dostupno.' });
}

function markPlayerReady(simulationId) {
  return requestWarApi(`${base(simulationId)}/ready`, { method: 'POST', body: {}, fallbackMessage: 'Spremnost nije zabelezena.' });
}

function markPlayerNotReady(simulationId) {
  return requestWarApi(`${base(simulationId)}/ready`, { method: 'DELETE', fallbackMessage: 'Spremnost nije povucena.' });
}

function answerProposal(simulationId, proposalId, answer) {
  return requestWarApi(`${base(simulationId)}/proposals/${proposalId}/${answer}`, {
    method: 'POST',
    body: {},
    fallbackMessage: 'Odgovor na predlog nije sacuvan.'
  });
}

export { answerProposal, fetchMultiplayerStatus, markPlayerNotReady, markPlayerReady };
