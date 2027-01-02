import { Router } from 'express';
import {
  createCityUniversity,
  getDevelopmentCompanies,
  getEngineer,
  getEngineers,
  getUniversities,
  getUniversityFocus,
  investInUniversity,
  saveUniversityFocus,
  updateUniversity
} from '../controllers/simulationEducationController.js';

const educationRoutes = Router({ mergeParams: true });

educationRoutes.post('/cities/:cityId/universities', createCityUniversity);
educationRoutes.post('/cities/:cityId/universities/:universityId/invest', investInUniversity);
educationRoutes.patch('/cities/:cityId/universities/:universityId', updateUniversity);
educationRoutes.get('/universities', getUniversities);
educationRoutes.get('/development-companies', getDevelopmentCompanies);
educationRoutes.get('/states/:stateId/university-focus', getUniversityFocus);
educationRoutes.post('/states/:stateId/university-focus', saveUniversityFocus);
educationRoutes.get('/engineers', getEngineers);
educationRoutes.get('/engineers/:engineerId', getEngineer);

export default educationRoutes;
