import { Router } from 'express';
import {
  deleteGeneralGoalRoute,
  getGeneral,
  postGeneralGoal,
  postGeneralGoalMove,
  postGeneralGoalUpdate
} from '../controllers/simulationGeneralController.js';

// General vojske (REQ-SW-400): montira se pod /simulations/:simulationId; opcije idu rutom mandata (general:<armyId>).
const generalRoutes = Router({ mergeParams: true });
const base = '/armies/:armyId/general';

generalRoutes.get(base, getGeneral);
generalRoutes.post(`${base}/goals`, postGeneralGoal);
generalRoutes.post(`${base}/goals/:goalId`, postGeneralGoalUpdate);
generalRoutes.post(`${base}/goals/:goalId/move`, postGeneralGoalMove);
generalRoutes.delete(`${base}/goals/:goalId`, deleteGeneralGoalRoute);

export default generalRoutes;
