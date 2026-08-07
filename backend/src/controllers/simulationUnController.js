import {
  createUnArmyRecord,
  createUnBudgetTransferRecord,
  createUnImfLoanRecord,
  createUnMembershipRequestRecord,
  createUnResolutionRecord,
  voteUnMembershipRequestRecord,
  voteUnResolutionRecord
} from '../services/simulationUnService.js';

function resolveUnStatusCode(message) {
  if (message.includes('nije pronadjena') || message.includes('nije pronadjen') || message === 'Simulacija nije pronadjena.') {
    return 404;
  }

  if (message.includes('vec') || message.includes('zavrseno')) {
    return 409;
  }

  return 400;
}

async function createUnMembershipRequestController(request, response) {
  try {
    const simulation = await createUnMembershipRequestRecord(request.params.simulationId, request.body);
    response.status(201).json({ data: simulation });
  } catch (error) {
    response.status(resolveUnStatusCode(error.message)).json({ message: error.message });
  }
}

async function voteUnMembershipRequestController(request, response) {
  try {
    const simulation = await voteUnMembershipRequestRecord(
      request.params.simulationId,
      request.params.requestId,
      request.body
    );
    response.status(200).json({ data: simulation });
  } catch (error) {
    response.status(resolveUnStatusCode(error.message)).json({ message: error.message });
  }
}

async function createUnResolutionController(request, response) {
  try {
    const simulation = await createUnResolutionRecord(request.params.simulationId, request.body);
    response.status(201).json({ data: simulation });
  } catch (error) {
    response.status(resolveUnStatusCode(error.message)).json({ message: error.message });
  }
}

async function voteUnResolutionController(request, response) {
  try {
    const simulation = await voteUnResolutionRecord(
      request.params.simulationId,
      request.params.resolutionId,
      request.body
    );
    response.status(200).json({ data: simulation });
  } catch (error) {
    response.status(resolveUnStatusCode(error.message)).json({ message: error.message });
  }
}

async function createUnBudgetTransferController(request, response) {
  try {
    const simulation = await createUnBudgetTransferRecord(request.params.simulationId, request.body);
    response.status(201).json({ data: simulation });
  } catch (error) {
    response.status(resolveUnStatusCode(error.message)).json({ message: error.message });
  }
}

async function createUnArmyController(request, response) {
  try {
    const simulation = await createUnArmyRecord(request.params.simulationId, request.body);
    response.status(201).json({ data: simulation });
  } catch (error) {
    response.status(resolveUnStatusCode(error.message)).json({ message: error.message });
  }
}

async function createUnImfLoanController(request, response) {
  try {
    const simulation = await createUnImfLoanRecord(request.params.simulationId, request.body);
    response.status(201).json({ data: simulation });
  } catch (error) {
    response.status(resolveUnStatusCode(error.message)).json({ message: error.message });
  }
}

export {
  createUnArmyController,
  createUnBudgetTransferController,
  createUnImfLoanController,
  createUnMembershipRequestController,
  createUnResolutionController,
  voteUnMembershipRequestController,
  voteUnResolutionController
};
