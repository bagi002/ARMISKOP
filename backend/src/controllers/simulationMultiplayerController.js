import { WarError } from '../services/warErrors.js';
import {
  acceptProposal,
  proposeIfConsentNeeded,
  rejectProposal
} from '../services/multiplayer/multiplayerProposalService.js';
import { getMultiplayerStatus, markNotReady, markReady } from '../services/multiplayer/multiplayerTurnService.js';

function sendError(response, error) {
  const status = error instanceof WarError ? error.statusCode : error.statusCode ?? 400;
  response.status(status).json({ message: error.message, code: error.code });
}

function requireMultiplayer(request, response) {
  if (request.multiplayer) return request.multiplayer;
  response.status(400).json({ message: 'Ova radnja postoji samo u multiplayer simulaciji.' });
  return null;
}

function handle(action) {
  return async (request, response) => {
    const context = requireMultiplayer(request, response);
    if (!context) return;
    try {
      response.status(200).json({ data: await action(context, request) });
    } catch (error) {
      sendError(response, error);
    }
  };
}

const getStatus = handle((context) => getMultiplayerStatus(context.simulationId));
const postReady = handle((context) => markReady(context.simulationId, context.playerId));
const deleteReady = handle((context) => markNotReady(context.simulationId, context.playerId));
const postAccept = handle((context, request) => acceptProposal(context.simulationId, context.playerId, Number(request.params.proposalId)));
const postReject = handle((context, request) => rejectProposal(context.simulationId, context.playerId, Number(request.params.proposalId)));

// U multiplayeru radnje koje traze pristanak drugog igraca postaju predlog; ostalo ide postojecem kontroleru.
function consentInterceptor(kind) {
  return async (request, response, next) => {
    if (!request.multiplayer) return next();
    try {
      const proposal = await proposeIfConsentNeeded(kind, {
        simulationId: request.multiplayer.simulationId,
        playerId: request.multiplayer.playerId,
        warId: Number(request.params.warId),
        body: request.body
      });
      if (!proposal) return next();
      response.status(202).json({ data: { proposal, pendingConsent: true } });
      return undefined;
    } catch (error) {
      sendError(response, error);
      return undefined;
    }
  };
}

export { consentInterceptor, deleteReady, getStatus, postAccept, postReady, postReject };
