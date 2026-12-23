import { shareInFlightGet } from './sharedGetRequest';
import { requestWarApi } from './simulationWarsApiClient';

const base = (simulationId) => `/simulations/${simulationId}/multiplayer`;

function fetchMultiplayerStatus(simulationId, { signal } = {}) {
  return requestWarApi(`${base(simulationId)}/status`, { signal, fallbackMessage: 'Stanje igrača trenutno nije dostupno.' });
}

// `turnNumber` je potez koji igrač vidi; ako je u međuvremenu obračunat, odgovor je 409 turn_already_processed (REQ-SW-1213).
function markPlayerReady(simulationId, turnNumber) {
  return requestWarApi(`${base(simulationId)}/ready`, { method: 'POST', body: { expectedTurnNumber: turnNumber }, fallbackMessage: 'Spremnost nije zabilježena.' });
}

function markPlayerNotReady(simulationId) {
  return requestWarApi(`${base(simulationId)}/ready`, { method: 'DELETE', fallbackMessage: 'Spremnost nije povučena.' });
}

function answerProposal(simulationId, proposalId, answer) {
  return requestWarApi(`${base(simulationId)}/proposals/${proposalId}/${answer}`, {
    method: 'POST',
    body: {},
    fallbackMessage: 'Odgovor na predlog nije sačuvan.'
  });
}

// Zauzimanje sjedista (REQ-SW-583); 409 seat_busy znaci da je sjediste aktivno na drugom racunaru.
function fetchSeats(simulationId, { signal } = {}) {
  return requestWarApi(`${base(simulationId)}/seats`, { signal, fallbackMessage: 'Spisak igrača trenutno nije dostupan.' });
}

// Cekaonica (REQ-SW-617): ko je prisutan i da li partija moze da krene; poziv je i heartbeat mog sjedista.
function fetchLobby(simulationId, { signal } = {}) {
  return requestWarApi(`${base(simulationId)}/lobby`, { signal, fallbackMessage: 'Čekaonica trenutno nije dostupna.' });
}

function claimSeat(simulationId, playerId, { force = false } = {}) {
  return requestWarApi(`${base(simulationId)}/seats/${playerId}/claim`, { method: 'POST', body: { force }, fallbackMessage: 'Mjesto nije zauzeto.' });
}

function releaseSeat(simulationId, playerId, { signal } = {}) {
  return requestWarApi(`${base(simulationId)}/seats/${playerId}/claim`, { method: 'DELETE', signal, fallbackMessage: 'Mjesto nije oslobođeno.' });
}

// Panel "Moja drzava" na Stabu (REQ-SW-584): otvorene stavke i ratovi drzava igraca.
function fetchCommandSummary(simulationId) {
  const path = `${base(simulationId)}/command-summary`;
  return shareInFlightGet(path, () => requestWarApi(path, {
    fallbackMessage: 'Stanje mojih država trenutno nije dostupno.'
  }), { simulationId });
}

// Izvještaj posljednjeg poteza za države igrača (REQ-SW-1382); null dok nijedan potez nije obračunat.
function fetchTurnReport(simulationId) {
  return requestWarApi(`${base(simulationId)}/turn-report`, { fallbackMessage: 'Izvještaj poteza trenutno nije dostupan.' });
}

// Jednokratni prelaz sa konfederacije na AI republiku (REQ-SW-612).
function takeOverConfederationMember(simulationId, memberStateId) {
  return requestWarApi(`${base(simulationId)}/confederation-takeover`, {
    method: 'POST',
    body: { memberStateId },
    fallbackMessage: 'Preuzimanje republike nije uspjelo.'
  });
}

// Izbor republike poslije mirnog raspuštanja KF (REQ-SW-1319); stateId null = ostajem u sadašnjoj državi.
function chooseDissolutionState(simulationId, stateId) {
  return requestWarApi(`${base(simulationId)}/dissolution-choice`, {
    method: 'POST',
    body: { stateId },
    fallbackMessage: 'Izbor republike nije sačuvan.'
  });
}

export {
  answerProposal,
  chooseDissolutionState,
  claimSeat,
  fetchCommandSummary,
  fetchTurnReport,
  fetchLobby,
  fetchMultiplayerStatus,
  fetchSeats,
  markPlayerNotReady,
  markPlayerReady,
  releaseSeat,
  takeOverConfederationMember
};
