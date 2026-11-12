import { requestUnApi } from './simulationUnApiClient';

export async function createSimulationUnTransfer(simulationId, payload) {
  return requestUnApi(simulationId, '/transfers', {
    body: {
      fromStateId: Number(payload.fromStateId),
      amount: Number(payload.amount)
    },
    fallbackMessage: 'Doslo je do greske prilikom transfera budzeta ka UN.'
  });
}

export async function createSimulationUnArmy(simulationId, payload) {
  return requestUnApi(simulationId, '/armies', {
    body: { name: payload.name?.trim() },
    fallbackMessage: 'Doslo je do greske prilikom kreiranja UN vojske.'
  });
}

// Predlog MMF kredita se cuva; isplacuje ga usvojena rezolucija koja ga navodi (REQ-SW-257).
export async function createSimulationUnImfLoan(simulationId, payload) {
  return requestUnApi(simulationId, '/imf-loans', {
    body: {
      proposerStateId: Number(payload.proposerStateId),
      toStateId: Number(payload.toStateId),
      principalAmount: Number(payload.principalAmount),
      interestPercent: Number(payload.interestPercent),
      installmentCount: Number(payload.installmentCount)
    },
    fallbackMessage: 'Doslo je do greske prilikom predlaganja MMF kredita.'
  });
}

export async function withdrawSimulationUnImfLoan(simulationId, loan) {
  return requestUnApi(simulationId, `/imf-loans/${loan.id}/withdraw`, {
    body: { proposerStateId: Number(loan.proposerStateId) },
    fallbackMessage: 'Doslo je do greske prilikom povlacenja predloga MMF kredita.'
  });
}
