import { requestUnApi } from './simulationUnApiClient';

export async function createSimulationUnTransfer(simulationId, payload) {
  return requestUnApi(simulationId, '/transfers', {
    body: {
      fromStateId: Number(payload.fromStateId),
      amount: Number(payload.amount)
    },
    fallbackMessage: 'Došlo je do greške prilikom transfera budžeta ka UN.'
  });
}

export async function createSimulationUnArmy(simulationId, payload) {
  return requestUnApi(simulationId, '/armies', {
    body: { name: payload.name?.trim() },
    fallbackMessage: 'Došlo je do greške prilikom kreiranja UN vojske.'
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
    fallbackMessage: 'Došlo je do greške prilikom predlaganja MMF kredita.'
  });
}

export async function withdrawSimulationUnImfLoan(simulationId, loan) {
  return requestUnApi(simulationId, `/imf-loans/${loan.id}/withdraw`, {
    body: { proposerStateId: Number(loan.proposerStateId) },
    fallbackMessage: 'Došlo je do greške prilikom povlačenja predloga MMF kredita.'
  });
}
