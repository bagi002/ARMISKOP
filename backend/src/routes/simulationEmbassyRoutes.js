import { getEmbassy, postDiplomat, postDiplomatRecall, postEmbassyInvestment } from '../controllers/simulationEmbassyController.js';

// Ambasade (REQ-SW-652, REQ-SW-653): stateId je drzava koja salje, hostId domacin.
function registerEmbassyRoutes(router) {
  const base = '/:simulationId/states/:stateId/embassies/:hostId';
  router.get(base, getEmbassy);
  router.post(`${base}/invest`, postEmbassyInvestment);
  router.post(`${base}/diplomats`, postDiplomat);
  router.post(`${base}/diplomats/recall`, postDiplomatRecall);
}

export { registerEmbassyRoutes };
