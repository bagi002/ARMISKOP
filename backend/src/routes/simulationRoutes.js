import { Router } from 'express';
import { createSimulation, listSimulations } from '../controllers/simulationController.js';

const simulationRoutes = Router();

simulationRoutes.get('/', listSimulations);
simulationRoutes.post('/', createSimulation);

export default simulationRoutes;
