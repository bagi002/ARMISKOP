import { Router } from 'express';
import {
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
} from '../controllers/simulationMultiplayerController.js';

const multiplayerRoutes = Router({ mergeParams: true });

multiplayerRoutes.get('/status', getStatus);
multiplayerRoutes.get('/command-summary', getSummary);
// Izvještaj posljednjeg poteza za države igrača (REQ-SW-1382).
multiplayerRoutes.get('/turn-report', getTurnReportRecord);
// Zauzimanje sjedista (REQ-SW-583).
multiplayerRoutes.get('/seats', getSeats);
// Cekaonica: partija krece kada svi igraci zauzmu svoja sjedista (REQ-SW-617).
multiplayerRoutes.get('/lobby', getLobbyStatus);
multiplayerRoutes.post('/seats/:playerId/claim', postClaim);
multiplayerRoutes.delete('/seats/:playerId/claim', deleteClaim);
multiplayerRoutes.post('/ready', postReady);
multiplayerRoutes.delete('/ready', deleteReady);
multiplayerRoutes.post('/proposals/:proposalId/accept', postAccept);
multiplayerRoutes.post('/proposals/:proposalId/reject', postReject);
// Jednokratni prelaz KF -> republika (REQ-SW-612).
multiplayerRoutes.post('/confederation-takeover', postConfederationTakeover);
// Izbor republike poslije mirnog raspuštanja KF (REQ-SW-1319).
multiplayerRoutes.post('/dissolution-choice', postDissolutionChoice);

export default multiplayerRoutes;
