import {
  getKinSupport,
  postExileFunds,
  postExileGovernment,
  postForeignBirthShare,
  postSponsoredUprising
} from '../controllers/simulationKinSupportController.js';

// Pomoc sunarodnicima (REQ-SW-649, REQ-SW-650).
function registerKinSupportRoutes(router) {
  const base = '/:simulationId/states/:stateId/national-support';
  router.get(base, getKinSupport);
  router.post(`${base}/government`, postExileGovernment);
  router.post(`${base}/funds`, postExileFunds);
  router.post(`${base}/uprising`, postSponsoredUprising);
  router.post(`${base}/birth-share`, postForeignBirthShare);
}

export { registerKinSupportRoutes };
