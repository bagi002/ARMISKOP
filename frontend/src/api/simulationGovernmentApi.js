import { requestWarApi } from './simulationWarsApiClient';

async function fetchStateGovernment(simulationId, stateId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/government`, {
    fallbackMessage: 'Vlada drzave trenutno nije dostupna.'
  });
}

async function appointGovernmentMember(simulationId, stateId, post, engineerId) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/government/appoint`, {
    method: 'POST',
    body: { post, engineerId },
    fallbackMessage: 'Imenovanje nije uspelo.'
  });
}

async function dismissGovernmentMember(simulationId, stateId, post) {
  return requestWarApi(`/simulations/${simulationId}/states/${stateId}/government/dismiss`, {
    method: 'POST',
    body: { post },
    fallbackMessage: 'Razresenje nije uspelo.'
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
    fallbackMessage: 'Cuvanje upravljanja nije uspelo.'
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
    fallbackMessage: 'Cuvanje opcije nije uspelo.'
  });
}

async function saveMandateSettings(simulationId, stateId, post, settings) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/mandates/${encodeURIComponent(post)}/settings`, {
    method: 'POST',
    body: settings,
    fallbackMessage: 'Cuvanje podesavanja nije uspelo.'
  });
}

async function answerPendingDecision(simulationId, stateId, decisionId, answer, extras = {}) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/pending-decisions/${decisionId}/${answer}`, {
    method: 'POST',
    body: extras,
    fallbackMessage: answer === 'veto'
      ? 'Veto nije uspio.'
      : answer === 'confirm' || answer === 'war'
        ? 'Potvrda odluke nije uspela.'
        : 'Odbijanje odluke nije uspelo.'
  });
}

async function fetchOpenPendingDecisions(simulationId) {
  return requestWarApi(`/simulations/${simulationId}/pending-decisions/open`, {
    fallbackMessage: 'Odluke na cekanju nisu dostupne.'
  });
}

async function deferPendingDecision(simulationId, stateId, decisionId) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/pending-decisions/${decisionId}/defer`, {
    method: 'POST',
    body: {},
    fallbackMessage: 'Odlaganje odluke nije uspjelo.'
  });
}

export {
  answerPendingDecision,
  deferPendingDecision,
  fetchOpenPendingDecisions,
  appointGovernmentMember,
  dismissGovernmentMember,
  fetchMandate,
  fetchMinistryDirective,
  fetchStateGovernment,
  reshuffleGovernment,
  saveMandateOption,
  saveMandateSettings,
  saveMinistryDirective
};
