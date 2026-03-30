import { Router } from 'express';
import { createSimulation, getSimulation, listSimulations } from '../controllers/simulationController.js';
import { createMarketWeapon } from '../controllers/simulationMarketController.js';
import { createState, updateState } from '../controllers/simulationStateController.js';

const simulationRoutes = Router();

simulationRoutes.get('/', listSimulations);
simulationRoutes.post('/', createSimulation);
simulationRoutes.post('/:simulationId/states', createState);
simulationRoutes.patch('/:simulationId/states/:stateId', updateState);
simulationRoutes.post('/:simulationId/market-weapons', createMarketWeapon);
simulationRoutes.get('/:simulationId', getSimulation);

export default simulationRoutes;
