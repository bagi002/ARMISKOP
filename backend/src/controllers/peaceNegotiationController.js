import { listNegotiationsForWar } from '../services/peace/peaceNegotiationReadService.js';
import { answerNegotiation } from '../services/peace/peaceNegotiationService.js';
import { openUprisingMediation } from '../services/peace/uprisingMediationService.js';
import { WarError } from '../services/warErrors.js';

// Pregovori o miru (REQ-SW-609): lista po ratu i radnje igraca nad tekucom rundom.
function sendError(response, error) {
  const status = error instanceof WarError ? error.statusCode : error.statusCode ?? 400;
  response.status(status).json({ message: error.message, code: error.code });
}

async function listWarNegotiations(request, response) {
  try {
    const playerId = request.multiplayer?.playerId ?? null;
    response.status(200).json({ data: await listNegotiationsForWar(Number(request.params.simulationId), Number(request.params.warId), playerId) });
  } catch (error) {
    sendError(response, error);
  }
}

function negotiationAction(action) {
  return async (request, response) => {
    if (!request.multiplayer?.playerId) {
      response.status(400).json({ message: 'Pregovor o miru vode igrači u partiji sa sjedištima.' });
      return;
    }
    try {
      const simulationId = Number(request.params.simulationId);
      const warId = Number(request.params.warId);
      await answerNegotiation(simulationId, warId, Number(request.params.negotiationId), request.multiplayer.playerId, action, request.body?.body ?? null);
      response.status(200).json({ data: await listNegotiationsForWar(simulationId, warId, request.multiplayer.playerId) });
    } catch (error) {
      sendError(response, error);
    }
  };
}

async function proposeUprisingMediation(request, response) {
  const playerId = request.multiplayer?.playerId;
  if (!playerId) {
    response.status(403).json({ message: 'Posredovanje može predložiti igrač koji vodi konfederaciju.' });
    return;
  }
  try {
    const { simulationId, warId } = request.params;
    const negotiation = await openUprisingMediation(Number(simulationId), Number(warId), Number(playerId));
    response.status(201).json({ data: { pendingConsent: true, negotiation } });
  } catch (error) {
    sendError(response, error);
  }
}

export { listWarNegotiations, negotiationAction, proposeUprisingMediation };
