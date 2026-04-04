import { createSimulationStateBudgetTransferRecord } from '../services/simulationStateBudgetTransferService.js';

function resolveStatusCode(message) {
  if (
    message === 'Simulacija nije pronadjena.' ||
    message === 'Drzava posiljalac nije pronadjena u ovoj simulaciji.' ||
    message === 'Drzava primalac nije pronadjena u ovoj simulaciji.'
  ) {
    return 404;
  }

  if (message.includes('nema dovoljno budzeta')) {
    return 409;
  }

  return 400;
}

async function createStateBudgetTransfer(request, response) {
  try {
    const simulation = await createSimulationStateBudgetTransferRecord(request.params.simulationId, request.body);
    response.status(201).json({
      data: simulation
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

export { createStateBudgetTransfer };
