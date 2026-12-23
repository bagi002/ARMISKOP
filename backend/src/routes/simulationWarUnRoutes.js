import { consentInterceptor } from '../controllers/simulationMultiplayerController.js';
import {
  closeUnMembershipRequestController,
  closeUnResolutionController,
  contributePeacekeepingController,
  createUnArmyController,
  createUnBudgetTransferController,
  createUnImfLoanController,
  withdrawUnImfLoanController,
  createUnMembershipRequestController,
  createUnResolutionController,
  endUnMembershipController,
  voteUnMembershipRequestController,
  voteUnResolutionController
} from '../controllers/simulationUnController.js';
import {
  addWarParticipants,
  createPeaceAgreement,
  createWar,
  getWarDetail,
  listWars,
  previewWar,
  updateWar
} from '../controllers/simulationWarController.js';
import { concludeBattle, getBattleDetail, withdrawBattleUnits } from '../controllers/simulationBattleController.js';
import { patchBattle } from '../controllers/simulationContactBattleController.js';
import { listWarNegotiations, negotiationAction, proposeUprisingMediation } from '../controllers/peaceNegotiationController.js';

function registerSimulationWarUnRoutes(router) {
  router.get('/:simulationId/wars', listWars);
  router.post('/:simulationId/wars', createWar);
  router.post('/:simulationId/wars/preview', previewWar);
  router.get('/:simulationId/wars/:warId', getWarDetail);
  router.patch('/:simulationId/wars/:warId', updateWar);
  router.post('/:simulationId/wars/:warId/participants', consentInterceptor('war_participants'), addWarParticipants);
  router.post('/:simulationId/wars/:warId/peace-agreements', consentInterceptor('peace_agreement'), createPeaceAgreement);
  // Pregovori o miru (REQ-SW-609): lista i radnje igraca (accept, reject, counter, withdraw).
  router.get('/:simulationId/wars/:warId/peace-negotiations', listWarNegotiations);
  router.post('/:simulationId/wars/:warId/uprising-mediation', proposeUprisingMediation);
  ['accept', 'reject', 'counter', 'withdraw'].forEach((action) => {
    router.post(`/:simulationId/wars/:warId/peace-negotiations/:negotiationId/${action}`, negotiationAction(action));
  });
  router.get('/:simulationId/wars/:warId/battles/:battleId', getBattleDetail);
  router.patch('/:simulationId/wars/:warId/battles/:battleId', patchBattle);
  router.post('/:simulationId/wars/:warId/battles/:battleId/withdrawals', withdrawBattleUnits);
  router.post('/:simulationId/wars/:warId/battles/:battleId/conclude', concludeBattle);
  router.post('/:simulationId/un/membership-requests', createUnMembershipRequestController);
  router.post('/:simulationId/un/membership-requests/:requestId/votes', voteUnMembershipRequestController);
  router.post('/:simulationId/un/membership-requests/:requestId/close', closeUnMembershipRequestController);
  router.delete('/:simulationId/un/members/:stateId', endUnMembershipController);
  router.post('/:simulationId/un/resolutions', createUnResolutionController);
  router.post('/:simulationId/un/resolutions/:resolutionId/votes', voteUnResolutionController);
  router.post('/:simulationId/un/resolutions/:resolutionId/close', closeUnResolutionController);
  router.post('/:simulationId/un/transfers', createUnBudgetTransferController);
  router.post('/:simulationId/un/armies', createUnArmyController);
  router.post('/:simulationId/un/peacekeeping/contribute', contributePeacekeepingController);
  router.post('/:simulationId/un/imf-loans', createUnImfLoanController);
  router.post('/:simulationId/un/imf-loans/:loanId/withdraw', withdrawUnImfLoanController);
}

export { registerSimulationWarUnRoutes };
