import { requestWarApi } from './simulationWarsApiClient';

// AI kompanije: pregled industrije, kartica firme i GM izmene (REQ-SW-172, REQ-SW-173).
const companiesPath = (simulationId) => `/simulations/${simulationId}/companies`;

function fetchIndustry(simulationId) {
  return requestWarApi(companiesPath(simulationId), { fallbackMessage: 'Pregled industrije nije dostupan.' });
}

function fetchCompany(simulationId, companyId) {
  return requestWarApi(`${companiesPath(simulationId)}/${companyId}`, { fallbackMessage: 'Kompanija nije dostupna.' });
}

function updateCompanyIdentity(simulationId, companyId, payload) {
  return requestWarApi(`${companiesPath(simulationId)}/${companyId}`, { method: 'PATCH', body: payload, fallbackMessage: 'Identitet nije sacuvan.' });
}

function updateCompanyGoals(simulationId, companyId, goals) {
  return requestWarApi(`${companiesPath(simulationId)}/${companyId}/goals`, { method: 'PUT', body: { goals }, fallbackMessage: 'Tezine ciljeva nisu sacuvane.' });
}

function interveneCompanyCash(simulationId, companyId, payload) {
  return requestWarApi(`${companiesPath(simulationId)}/${companyId}/cash`, { method: 'POST', body: payload, fallbackMessage: 'Intervencija nije izvrsena.' });
}

function adjustCompanyStock(simulationId, companyId, payload) {
  return requestWarApi(`${companiesPath(simulationId)}/${companyId}/stock`, { method: 'POST', body: payload, fallbackMessage: 'Zaliha nije korigovana.' });
}

function updateCompanyParameter(simulationId, companyId, paramKey, payload) {
  return requestWarApi(`${companiesPath(simulationId)}/${companyId}/parameters/${paramKey}`, {
    method: 'PUT', body: payload, fallbackMessage: 'Parametar nije sacuvan.'
  });
}

function addCompanyProduct(simulationId, companyId, payload) {
  return requestWarApi(`${companiesPath(simulationId)}/${companyId}/products`, { method: 'POST', body: payload, fallbackMessage: 'Proizvod nije dodat.' });
}

export {
  addCompanyProduct,
  adjustCompanyStock,
  fetchCompany,
  fetchIndustry,
  interveneCompanyCash,
  updateCompanyIdentity,
  updateCompanyGoals,
  updateCompanyParameter
};
