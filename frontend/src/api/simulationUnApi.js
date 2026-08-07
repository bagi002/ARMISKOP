const runtimeHost = globalThis.location?.hostname ?? 'localhost';
const runtimeApiUrl = `http://${runtimeHost}:3001/api`;
const API_BASE_URL = import.meta.env.VITE_API_URL ?? runtimeApiUrl;

async function parseApiResponse(response, fallbackMessage) {
  const responseText = await response.text();
  let responseBody = null;

  try {
    responseBody = responseText ? JSON.parse(responseText) : null;
  } catch (_error) {
    responseBody = null;
  }

  if (!response.ok) {
    throw new Error(responseBody?.message ?? `${fallbackMessage} (HTTP ${response.status})`);
  }

  return responseBody?.data;
}

function normalizeRestrictions(rawRestrictions) {
  const restrictions = rawRestrictions ?? {};

  return {
    marketPurchaseBan: Boolean(restrictions.marketPurchaseBan),
    blockedCategories: Array.isArray(restrictions.blockedCategories) ? restrictions.blockedCategories : [],
    unTaxPercent:
      restrictions.unTaxPercent === null || restrictions.unTaxPercent === undefined || restrictions.unTaxPercent === ''
        ? null
        : Number(restrictions.unTaxPercent)
  };
}

function normalizeCondition(rawCondition) {
  const condition = rawCondition ?? {};

  return {
    type: condition.type || null,
    category: condition.category || null,
    threshold:
      condition.threshold === null || condition.threshold === undefined || condition.threshold === ''
        ? null
        : Number(condition.threshold)
  };
}

export async function createSimulationUnMembershipRequest(simulationId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/un/membership-requests`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      stateId: Number(payload.stateId)
    })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom podnosenja zahteva za ulazak u UN.');
}

export async function voteSimulationUnMembershipRequest(simulationId, requestId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/un/membership-requests/${requestId}/votes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voterStateId: Number(payload.voterStateId),
      vote: payload.vote
    })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom glasanja o zahtevu za clanstvo u UN.');
}

export async function createSimulationUnResolution(simulationId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/un/resolutions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      title: payload.title?.trim(),
      description: payload.description?.trim(),
      proposerStateId: Number(payload.proposerStateId),
      targetScope: payload.targetScope,
      targetStateId:
        payload.targetScope === 'state' && payload.targetStateId !== null && payload.targetStateId !== undefined
          ? Number(payload.targetStateId)
          : null,
      baseRestrictions: normalizeRestrictions(payload.baseRestrictions),
      condition: normalizeCondition(payload.condition),
      conditionalRestrictions: normalizeRestrictions(payload.conditionalRestrictions)
    })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom kreiranja UN rezolucije.');
}

export async function voteSimulationUnResolution(simulationId, resolutionId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/un/resolutions/${resolutionId}/votes`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      voterStateId: Number(payload.voterStateId),
      vote: payload.vote
    })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom glasanja o UN rezoluciji.');
}

export async function createSimulationUnTransfer(simulationId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/un/transfers`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fromStateId: Number(payload.fromStateId),
      amount: Number(payload.amount)
    })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom transfera budzeta ka UN.');
}

export async function createSimulationUnArmy(simulationId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/un/armies`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      name: payload.name?.trim()
    })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom kreiranja UN vojske.');
}

export async function createSimulationUnImfLoan(simulationId, payload) {
  const response = await fetch(`${API_BASE_URL}/simulations/${simulationId}/un/imf-loans`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      toStateId: Number(payload.toStateId),
      resolutionId: Number(payload.resolutionId),
      principalAmount: Number(payload.principalAmount),
      interestPercent: Number(payload.interestPercent),
      installmentCount: Number(payload.installmentCount)
    })
  });

  return parseApiResponse(response, 'Doslo je do greske prilikom odobravanja MMF kredita.');
}
