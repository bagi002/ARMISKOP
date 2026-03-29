import { Router } from 'express';
import { createSimulation, getSimulation, listSimulations } from '../controllers/simulationController.js';

const simulationRoutes = Router();

simulationRoutes.get('/', listSimulations);
simulationRoutes.post('/', createSimulation);
simulationRoutes.get('/:simulationId', getSimulation);

export default simulationRoutes;
