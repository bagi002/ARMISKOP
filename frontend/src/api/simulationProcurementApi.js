import { requestWarApi } from './simulationWarsApiClient';

// Market ponuda, pregovori i ugovori sa kompanijama (REQ-SW-160..164, REQ-SW-171).
function toQuery(params) {
  const entries = Object.entries(params ?? {}).filter(([, value]) => value !== null && value !== undefined && value !== '');
  return entries.length > 0 ? `?${new URLSearchParams(entries).toString()}` : '';
}

const base = (simulationId) => `/simulations/${simulationId}`;

function fetchMarketOffers(simulationId, stateId) {
  return requestWarApi(`${base(simulationId)}/market/offers${toQuery({ stateId })}`, { fallbackMessage: 'Ponude marketa nisu dostupne.' });
}

// Uz stateId pregled dodaje i naruceno naoruzanje te drzave (REQ-SW-800).
function fetchMarketOverview(simulationId, stateId = null) {
  return requestWarApi(`${base(simulationId)}/market/overview${toQuery({ stateId })}`, { fallbackMessage: 'Pregled tržišta nije dostupan.' });
}

function fetchMarketPolicy(simulationId) {
  return requestWarApi(`${base(simulationId)}/market/policy`, { fallbackMessage: 'Politika tržišta nije dostupna.' });
}

function updateMarketPolicy(simulationId, payload) {
  return requestWarApi(`${base(simulationId)}/market/policy`, { method: 'PUT', body: payload, fallbackMessage: 'Politika tržišta nije sačuvana.' });
}

function fetchNegotiations(simulationId, filters) {
  return requestWarApi(`${base(simulationId)}/negotiations${toQuery(filters)}`, { fallbackMessage: 'Pregovori nisu dostupni.' });
}

function requestContractOffer(simulationId, payload) {
  return requestWarApi(`${base(simulationId)}/negotiations`, { method: 'POST', body: payload, fallbackMessage: 'Zahtjev za ponudu nije poslat.' });
}

function counterContractOffer(simulationId, negotiationId, payload) {
  return requestWarApi(`${base(simulationId)}/negotiations/${negotiationId}/counter`, {
    method: 'POST', body: payload, fallbackMessage: 'Kontraponuda nije poslata.'
  });
}

function signContractOffer(simulationId, negotiationId, payload) {
  return requestWarApi(`${base(simulationId)}/negotiations/${negotiationId}/sign`, {
    method: 'POST', body: payload, fallbackMessage: 'Ugovor nije potpisan.'
  });
}

function cancelContractNegotiation(simulationId, negotiationId) {
  return requestWarApi(`${base(simulationId)}/negotiations/${negotiationId}/cancel`, { method: 'POST', fallbackMessage: 'Pregovor nije zatvoren.' });
}

function fetchContracts(simulationId, filters) {
  return requestWarApi(`${base(simulationId)}/contracts${toQuery(filters)}`, { fallbackMessage: 'Ugovori nisu dostupni.' });
}

function prepayContract(simulationId, contractId, payAll = false) {
  return requestWarApi(`${base(simulationId)}/contracts/${contractId}/prepay`, {
    method: 'POST', body: { all: payAll }, fallbackMessage: 'Uplata nije izvršena.'
  });
}

function annexContract(simulationId, contractId, shiftTurns) {
  return requestWarApi(`${base(simulationId)}/contracts/${contractId}/annex`, {
    method: 'POST', body: { shiftTurns }, fallbackMessage: 'Aneks nije potpisan.'
  });
}

function cancelContract(simulationId, contractId) {
  return requestWarApi(`${base(simulationId)}/contracts/${contractId}/cancel`, { method: 'POST', fallbackMessage: 'Ugovor nije otkazan.' });
}

// Raspored potpisanog ugovora u jedinicu ili holding (REQ-SW-205).
function allocateContract(simulationId, contractId, payload) {
  return requestWarApi(`${base(simulationId)}/contracts/${contractId}/allocation`, {
    method: 'POST', body: payload, fallbackMessage: 'Raspored naoružanja nije sačuvan.'
  });
}

// Tenderi drzave: raspisivanje sa trenutnim ponudama, izbor ponude i otkaz (REQ-SW-287..289).
function fetchTenders(simulationId, filters) {
  return requestWarApi(`${base(simulationId)}/tenders${toQuery(filters)}`, { fallbackMessage: 'Tenderi nisu dostupni.' });
}

// Najjači model na tržištu i najjači koji kompanije sada mogu razviti, po kategoriji (REQ-SW-1483).
function fetchTenderLimits(simulationId) {
  return requestWarApi(`${base(simulationId)}/tenders/limits`, { fallbackMessage: 'Granice tendera nisu dostupne.' });
}

function createTender(simulationId, payload) {
  return requestWarApi(`${base(simulationId)}/tenders`, { method: 'POST', body: payload, fallbackMessage: 'Tender nije raspisan.' });
}

function awardTender(simulationId, tenderId, bidId) {
  return requestWarApi(`${base(simulationId)}/tenders/${tenderId}/award`, { method: 'POST', body: { bidId }, fallbackMessage: 'Ponuda nije izabrana.' });
}

function allocateTender(simulationId, tenderId, payload) {
  return requestWarApi(`${base(simulationId)}/tenders/${tenderId}/allocation`, { method: 'POST', body: payload, fallbackMessage: 'Raspored nije sačuvan.' });
}

function cancelTender(simulationId, tenderId) {
  return requestWarApi(`${base(simulationId)}/tenders/${tenderId}/cancel`, { method: 'POST', fallbackMessage: 'Tender nije otkazan.' });
}

export {
  allocateContract,
  allocateTender,
  awardTender,
  cancelTender,
  createTender,
  fetchTenderLimits,
  fetchTenders,
  annexContract,
  cancelContract,
  cancelContractNegotiation,
  counterContractOffer,
  fetchContracts,
  fetchMarketOffers,
  fetchMarketOverview,
  fetchMarketPolicy,
  fetchNegotiations,
  prepayContract,
  requestContractOffer,
  signContractOffer,
  updateMarketPolicy
};
