import { shareInFlightGet } from './sharedGetRequest';
import { requestWarApi } from './simulationWarsApiClient';

async function fetchStateGovernment(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/government`, {
    fallbackMessage: 'Vlada države trenutno nije dostupna.'
  });
}

// Godišnji izvještaj vlade o ulaganjima (REQ-SW-1668).
async function fetchAnnualReport(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/government/annual-report`, {
    fallbackMessage: 'Godišnji izvještaj trenutno nije dostupan.'
  });
}

async function appointGovernmentMember(simulationId, stateId, post, engineerId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/government/appoint`, {
    method: 'POST',
    body: { post, engineerId },
    fallbackMessage: 'Imenovanje nije uspjelo.'
  });
}

async function dismissGovernmentMember(simulationId, stateId, post) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/government/dismiss`, {
    method: 'POST',
    body: { post },
    fallbackMessage: 'Razrješenje nije uspjelo.'
  });
}

async function reshuffleGovernment(simulationId, stateId, assignments) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/government/reshuffle`, {
    method: 'POST',
    body: { assignments },
    fallbackMessage: 'Rekonstrukcija vlade nije uspjela.'
  });
}

async function fetchMinistryDirective(simulationId, stateId, ministry) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/government/directives/${ministry}`, {
    fallbackMessage: 'Upravljanje ministarstvom trenutno nije dostupno.'
  });
}

async function saveMinistryDirective(simulationId, stateId, ministry, directive) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/government/directives/${ministry}`, {
    method: 'POST',
    body: { directive },
    fallbackMessage: 'Čuvanje upravljanja nije uspjelo.'
  });
}

const governmentPath = (simulationId, stateId) => `/simulations/${simulationId}/states/${stateId}/government`;

async function fetchMandate(simulationId, stateId, post) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/mandates/${encodeURIComponent(post)}`, {
    fallbackMessage: 'Mandat funkcije trenutno nije dostupan.'
  });
}

async function saveMandateOption(simulationId, stateId, post, optionKey, patch) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/mandates/${encodeURIComponent(post)}/options/${encodeURIComponent(optionKey)}`, {
    method: 'POST',
    body: patch,
    fallbackMessage: 'Čuvanje opcije nije uspjelo.'
  });
}

async function saveMandateOptions(simulationId, stateId, post, options) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/mandates/${encodeURIComponent(post)}/options`, {
    method: 'POST',
    body: { options },
    fallbackMessage: 'Čuvanje stila nije uspjelo.'
  });
}

async function saveMandateSettings(simulationId, stateId, post, settings) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/mandates/${encodeURIComponent(post)}/settings`, {
    method: 'POST',
    body: settings,
    fallbackMessage: 'Čuvanje podešavanja nije uspjelo.'
  });
}

function fetchStatePendingDecisions(simulationId, stateId, { signal } = {}) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/pending-decisions`, {
    signal, fallbackMessage: 'Zahtjevi članica trenutno nisu dostupni.'
  });
}

async function answerPendingDecision(simulationId, stateId, decisionId, answer, extras = {}) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/pending-decisions/${decisionId}/${answer}`, {
    method: 'POST',
    body: extras,
    fallbackMessage: answer === 'veto'
      ? 'Veto nije uspio.'
      : answer === 'confirm' || answer === 'war'
        ? 'Potvrda odluke nije uspjela.'
        : 'Odbijanje odluke nije uspjelo.'
  });
}

// Istovremeni pozivi (ladica depesa, Središte, ponovno montiranje) dijele jedan zahtjev u letu po sjedištu (#608, #924).
function fetchOpenPendingDecisions(simulationId) {
  const path = `/simulations/${simulationId}/pending-decisions/open`;
  return shareInFlightGet(path, () => requestWarApi(path, {
    fallbackMessage: 'Odluke na čekanju nisu dostupne.'
  }), { simulationId });
}

async function deferPendingDecision(simulationId, stateId, decisionId) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/pending-decisions/${decisionId}/defer`, {
    method: 'POST',
    body: {},
    fallbackMessage: 'Odlaganje odluke nije uspjelo.'
  });
}

function fetchRightsDemands(simulationId, stateId, { signal } = {}) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/rights-demands`, {
    signal, fallbackMessage: 'Odnosi i prihodi republika trenutno nisu dostupni.'
  });
}

// Jedno slanje za sve republike (REQ-SW-1410): answers je [{ decisionId, answer, contributionPercent, rules }], a svaka ima svoj ishod.
function answerRightsDemands(simulationId, stateId, answers) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/rights-demands/answers`, {
    method: 'POST', body: { answers }, fallbackMessage: 'Odgovori republikama nisu poslati.'
  });
}

export {
  fetchAnnualReport,
  answerPendingDecision,
  answerRightsDemands,
  fetchRightsDemands,
  deferPendingDecision,
  fetchOpenPendingDecisions,
  fetchStatePendingDecisions,
  appointGovernmentMember,
  dismissGovernmentMember,
  fetchMandate,
  fetchMinistryDirective,
  fetchStateGovernment,
  reshuffleGovernment,
  saveMandateOption,
  saveMandateOptions,
  saveMandateSettings,
  saveMinistryDirective
};
