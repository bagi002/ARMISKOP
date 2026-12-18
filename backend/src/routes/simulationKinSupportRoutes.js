import {
  getKinSupport,
  postExileFunds,
  postExileGovernment,
  postForeignBirthShare,
  postKinRequest,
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
  // Zahtjevi stvorenim drzavama (REQ-SW-912, Issue #397).
  router.post(`${base}/requests`, postKinRequest);
}

export { registerKinSupportRoutes };
