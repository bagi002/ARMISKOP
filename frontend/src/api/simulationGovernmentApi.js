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

async function answerPendingDecision(simulationId, stateId, decisionId, answer) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/pending-decisions/${decisionId}/${answer}`, {
    method: 'POST',
    fallbackMessage: answer === 'confirm' ? 'Potvrda odluke nije uspela.' : 'Odbijanje odluke nije uspelo.'
  });
}

async function fetchGovernmentBudget(simulationId, stateId) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/budget-cycle`, {
    fallbackMessage: 'Budzet vlade trenutno nije dostupan.'
  });
}

async function saveStrategyProfile(simulationId, stateId, profile) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/strategy-profile`, {
    method: 'POST',
    body: { profile },
    fallbackMessage: 'Cuvanje profila nije uspelo.'
  });
}

async function saveBudgetOverride(simulationId, stateId, active) {
  return requestWarApi(`${governmentPath(simulationId, stateId)}/budget-override`, {
    method: 'POST',
    body: { active },
    fallbackMessage: 'Izmjena zakljucavanja budzeta nije uspjela.'
  });
}

export {
  answerPendingDecision,
  fetchGovernmentBudget,
  saveBudgetOverride,
  saveStrategyProfile,
  appointGovernmentMember,
  dismissGovernmentMember,
  fetchMandate,
  fetchMinistryDirective,
  fetchStateGovernment,
  saveMandateOption,
  saveMandateSettings,
  saveMinistryDirective
};
