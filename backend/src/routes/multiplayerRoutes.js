import { Router } from 'express';
import {
  deleteReady,
  getStatus,
  postAccept,
  postReady,
  postReject
} from '../controllers/simulationMultiplayerController.js';

const multiplayerRoutes = Router({ mergeParams: true });

multiplayerRoutes.get('/status', getStatus);
multiplayerRoutes.post('/ready', postReady);
multiplayerRoutes.delete('/ready', deleteReady);
multiplayerRoutes.post('/proposals/:proposalId/accept', postAccept);
multiplayerRoutes.post('/proposals/:proposalId/reject', postReject);

export default multiplayerRoutes;
