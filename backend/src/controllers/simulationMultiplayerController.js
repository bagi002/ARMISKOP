import { WarError } from '../services/warErrors.js';
import { openPlayerNegotiation } from '../services/peace/peaceNegotiationService.js';
import {
  acceptProposal,
  proposeIfConsentNeeded,
  rejectProposal
} from '../services/multiplayer/multiplayerProposalService.js';
import { getMultiplayerStatus, markNotReady, markReady } from '../services/multiplayer/multiplayerTurnService.js';
import { parseExpectedTurnNumber } from '../services/simulationTurnGuard.js';
import { takeOverConfederationMember } from '../services/confederation/confederationTakeoverService.js';
import { chooseDissolutionState } from '../services/confederation/dissolutionChoiceService.js';
import { emptyCommandSummary, getCommandSummary } from '../services/multiplayer/commandSummaryService.js';
import { getTurnReport } from '../services/turnReport/turnReportService.js';
import { claimSeat, heartbeatSeat, listSeats, releaseSeat } from '../services/multiplayer/seatClaimService.js';
import { getLobby } from '../services/multiplayer/lobbyService.js';

function sendError(response, error) {
  const status = error instanceof WarError ? error.statusCode : error.statusCode ?? 400;
  response.status(status).json({ message: error.message, code: error.code, ...(error.details ? { details: error.details } : {}) });
}

function requireMultiplayer(request, response) {
  if (request.multiplayer) return request.multiplayer;
  response.status(400).json({ message: 'Ova radnja postoji samo u partiji sa igračima.' });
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

// Provjera stanja je i heartbeat sjedista (REQ-SW-583); `seat` kaze da li je sjediste i dalje moje.
const getStatus = handle(async (context, request) => ({
  ...(await getMultiplayerStatus(context.simulationId)),
  seat: await heartbeatSeat(context.simulationId, context.playerId, request.get('x-client-id'))
}));
// Cekaonica (REQ-SW-617): ko je prisutan i da li partija moze da krene.
const getLobbyStatus = handle((context, request) => getLobby(context.simulationId, context.playerId, request.get('x-client-id')));
const getSeats = handle((context, request) => listSeats(context.simulationId, request.get('x-client-id')));
const postClaim = handle((context, request) => claimSeat(context.simulationId, Number(request.params.playerId), request.get('x-client-id'), { force: Boolean(request.body?.force) }));
const deleteClaim = handle((context, request) => releaseSeat(context.simulationId, Number(request.params.playerId), request.get('x-client-id')));
// Panel "Moja drzava" na Stabu (REQ-SW-584): u GM partiji vraca prazan sazetak umjesto 400.
function handlePlayerRead(read, emptyValue) {
  return async (request, response) => {
    try {
      if (!request.multiplayer) {
        response.status(200).json({ data: emptyValue() });
        return;
      }
      if (!request.multiplayer.playerId) {
        response.status(403).json({ message: 'Izaberi igrača da bi otvorio ovu stranicu.' });
        return;
      }
      response.status(200).json({ data: await read(request.multiplayer.simulationId, request.multiplayer.playerId) });
    } catch (error) {
      sendError(response, error);
    }
  };
}

const getSummary = handlePlayerRead(getCommandSummary, () => emptyCommandSummary(null));
// Izvještaj poteza (REQ-SW-1382) postoji samo za igrača; GM partija dobija null.
const getTurnReportRecord = handlePlayerRead(getTurnReport, () => null);
const postReady = handle((context, request) => markReady(context.simulationId, context.playerId, parseExpectedTurnNumber(request.body)));
const deleteReady = handle((context) => markNotReady(context.simulationId, context.playerId));
const postAccept = handle((context, request) => acceptProposal(context.simulationId, context.playerId, Number(request.params.proposalId)));
const postReject = handle((context, request) => rejectProposal(context.simulationId, context.playerId, Number(request.params.proposalId)));
const postConfederationTakeover = handle((context, request) => (
  takeOverConfederationMember(context.simulationId, context.playerId, Number(request.body?.memberStateId))
));

// Izbor republike poslije mirnog raspuštanja KF (REQ-SW-1319); stateId null = ostajem.
const postDissolutionChoice = handle((context, request) => {
  const value = request.body?.stateId;
  return chooseDissolutionState(context.simulationId, context.playerId, value === null || value === undefined ? null : Number(value));
});

// U multiplayeru radnje koje traze pristanak drugog igraca postaju predlog; ostalo ide postojecem kontroleru.
function consentInterceptor(kind) {
  return async (request, response, next) => {
    if (!request.multiplayer) return next();
    try {
      // Mir u partiji sa igracima postaje pregovor sa kontra-ponudama (REQ-SW-609), ne jednokratni predlog.
      if (kind === 'peace_agreement') {
        const negotiation = await openPlayerNegotiation(request.multiplayer.simulationId, Number(request.params.warId), request.multiplayer.playerId, request.body);
        if (!negotiation) return next();
        response.status(202).json({ data: { negotiation, pendingConsent: true } });
        return undefined;
      }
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

export {
  consentInterceptor,
  deleteClaim,
  deleteReady,
  getLobbyStatus,
  getSeats,
  getStatus,
  getSummary,
  getTurnReportRecord,
  postAccept,
  postClaim,
  postConfederationTakeover,
  postDissolutionChoice,
  postReady,
  postReject
};
