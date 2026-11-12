import { Router } from 'express';
import {
  createCityUniversity,
  getEngineer,
  getEngineers,
  getUniversities,
  investInUniversity,
  updateUniversity
} from '../controllers/simulationEducationController.js';

const educationRoutes = Router({ mergeParams: true });

educationRoutes.post('/cities/:cityId/universities', createCityUniversity);
educationRoutes.post('/cities/:cityId/universities/:universityId/invest', investInUniversity);
educationRoutes.patch('/cities/:cityId/universities/:universityId', updateUniversity);
educationRoutes.get('/universities', getUniversities);
educationRoutes.get('/engineers', getEngineers);
educationRoutes.get('/engineers/:engineerId', getEngineer);

export default educationRoutes;
