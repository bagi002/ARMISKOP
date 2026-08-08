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

export async function createSimulationUnImfLoan(simulationId, payload) {
  return requestUnApi(simulationId, '/imf-loans', {
    body: {
      toStateId: Number(payload.toStateId),
      resolutionId: Number(payload.resolutionId),
      principalAmount: Number(payload.principalAmount),
      interestPercent: Number(payload.interestPercent),
      installmentCount: Number(payload.installmentCount)
    },
    fallbackMessage: 'Doslo je do greske prilikom odobravanja MMF kredita.'
  });
}
