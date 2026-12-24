import { requestWarApi } from './simulationWarsApiClient.js';

// Trajna pravila za zahtjeve republika (REQ-SW-1444); svaki odgovor nosi cijeli spisak { rules, members }.
const path = (simulationId, stateId) => `/simulations/${simulationId}/states/${stateId}/government/demand-rules`;
const send = (url, body) => requestWarApi(url, { method: 'POST', body, fallbackMessage: 'Trajno pravilo nije sačuvano.' });

const fetchDemandRules = (simulationId, stateId) => requestWarApi(path(simulationId, stateId), { fallbackMessage: 'Trajna pravila trenutno nisu dostupna.' });
const saveDemandRules = (simulationId, stateId, rule) => send(path(simulationId, stateId), rule);
const setDemandRuleActive = (simulationId, stateId, ruleId, isActive) => send(`${path(simulationId, stateId)}/${ruleId}/active`, { isActive });
const removeDemandRule = (simulationId, stateId, ruleId) => send(`${path(simulationId, stateId)}/${ruleId}/remove`, {});

export { fetchDemandRules, removeDemandRule, saveDemandRules, setDemandRuleActive };
