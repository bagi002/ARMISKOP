import { Router } from 'express';
import { createScienceCenter, getStateScience, investInScienceCenter, patchScienceCenter } from '../controllers/simulationScienceController.js';

const scienceRoutes = Router({ mergeParams: true });

scienceRoutes.post('/cities/:cityId/universities/:universityId/science-center', createScienceCenter);
scienceRoutes.post('/cities/:cityId/science-centers/:centerId/invest', investInScienceCenter);
scienceRoutes.patch('/cities/:cityId/science-centers/:centerId', patchScienceCenter);
scienceRoutes.get('/states/:stateId/science', getStateScience);

export default scienceRoutes;
