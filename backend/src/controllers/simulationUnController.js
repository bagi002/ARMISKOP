import {
  closeUnMembershipRequestRecord,
  closeUnResolutionRecord,
  contributePeacekeepingRecord,
  createUnArmyRecord,
  createUnBudgetTransferRecord,
  createUnImfLoanRecord,
  withdrawUnImfLoanRecord,
  createUnMembershipRequestRecord,
  createUnResolutionRecord,
  endUnMembershipRecord,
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

function createUnRequestHandler(runUnOperation, successStatusCode) {
  return async function handleUnRequest(request, response) {
    try {
      const simulation = await runUnOperation(request);
      response.status(successStatusCode).json({ data: simulation });
    } catch (error) {
      response.status(resolveUnStatusCode(error.message)).json({ message: error.message });
    }
  };
}

const createUnMembershipRequestController = createUnRequestHandler(
  (request) => createUnMembershipRequestRecord(request.params.simulationId, request.body),
  201
);

const voteUnMembershipRequestController = createUnRequestHandler(
  (request) => voteUnMembershipRequestRecord(request.params.simulationId, request.params.requestId, request.body),
  200
);

const closeUnMembershipRequestController = createUnRequestHandler(
  (request) => closeUnMembershipRequestRecord(request.params.simulationId, request.params.requestId),
  200
);

const endUnMembershipController = createUnRequestHandler(
  (request) => endUnMembershipRecord(request.params.simulationId, request.params.stateId, request.body),
  200
);

const createUnResolutionController = createUnRequestHandler(
  (request) => createUnResolutionRecord(request.params.simulationId, request.body),
  201
);

const voteUnResolutionController = createUnRequestHandler(
  (request) => voteUnResolutionRecord(request.params.simulationId, request.params.resolutionId, request.body),
  200
);

const closeUnResolutionController = createUnRequestHandler(
  (request) => closeUnResolutionRecord(request.params.simulationId, request.params.resolutionId),
  200
);

const createUnBudgetTransferController = createUnRequestHandler(
  (request) => createUnBudgetTransferRecord(request.params.simulationId, request.body),
  201
);

const createUnArmyController = createUnRequestHandler(
  (request) => createUnArmyRecord(request.params.simulationId, request.body),
  201
);

const withdrawUnImfLoanController = createUnRequestHandler(
  (request) => withdrawUnImfLoanRecord(request.params.simulationId, request.params.loanId, request.body)
);

const createUnImfLoanController = createUnRequestHandler(
  (request) => createUnImfLoanRecord(request.params.simulationId, request.body),
  201
);

const contributePeacekeepingController = createUnRequestHandler(
  (request) => contributePeacekeepingRecord(request.params.simulationId, request.body),
  201
);

export {
  closeUnMembershipRequestController,
  closeUnResolutionController,
  contributePeacekeepingController,
  createUnArmyController,
  createUnBudgetTransferController,
  createUnImfLoanController,
  withdrawUnImfLoanController,
  createUnMembershipRequestController,
  createUnResolutionController,
  endUnMembershipController,
  voteUnMembershipRequestController,
  voteUnResolutionController
};
