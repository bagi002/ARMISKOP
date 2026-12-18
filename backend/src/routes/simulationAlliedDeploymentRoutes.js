import { getDeployments, postDeployment, postDeploymentReturn } from '../controllers/simulationAlliedDeploymentController.js';

// Jedinice poslate savezniku (REQ-SW-936, REQ-SW-939): stateId je posiljalac.
function registerAlliedDeploymentRoutes(router) {
  const base = '/:simulationId/states/:stateId/allied-deployments';
  router.get(base, getDeployments);
  router.post(base, postDeployment);
  router.post(`${base}/:deploymentId/return`, postDeploymentReturn);
}

export { registerAlliedDeploymentRoutes };
