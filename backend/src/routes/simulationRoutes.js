import { Router } from 'express';
import {
  createSimulation,
  deleteSimulation,
  getSimulation,
  listSimulations
} from '../controllers/simulationController.js';
import { executeNextTurn, getNextTurnBattlePreview } from '../controllers/simulationNextTurnController.js';
import { deleteGroupOrder, patchArmyBaseCity, postGroupOrder } from '../controllers/simulationMovementController.js';
import {
  createArmy,
  deleteArmy,
  getArmy,
  modernizeArmyWeaponStack,
  renameArmy,
  retireArmyWeaponStack,
  sellArmyWeaponStack,
  transferArmyWeaponStack
} from '../controllers/simulationArmyController.js';
import {
  convertArmyGroupType,
  createArmyGroup,
  deleteArmyGroup,
  disbandArmyUnit,
  refillArmyGroup,
  setArmyGroupFormation,
  updateArmyGroup,
  upgradeArmyGroup
} from '../controllers/simulationArmyGroupController.js';
import { pullArmyGroupFromLessElite, setArmyGroupEliteLevel } from '../controllers/simulationArmyEliteController.js';
import {
  transferArmyGroupToArmy,
  transferArmyWeaponStacksToArmy,
  transferArmyWeaponStackToArmy
} from '../controllers/simulationArmyCrossTransferController.js';
import { previewMarketPrice } from '../controllers/simulationMarketController.js';
import companyRoutes from './companyRoutes.js';
import multiplayerRoutes from './multiplayerRoutes.js';
import { multiplayerGate } from '../middleware/multiplayerGate.js';
import diplomacyRoutes from './diplomacyRoutes.js';
import governmentRoutes from './governmentRoutes.js';
import generalRoutes from './generalRoutes.js';
import { consentInterceptor } from '../controllers/simulationMultiplayerController.js';
import procurementRoutes from './procurementRoutes.js';
import educationRoutes from './educationRoutes.js';
import { listWeaponModernizationPresets } from '../controllers/simulationWeaponModernizationPresetController.js';
import { createStateBudgetTransfer } from '../controllers/simulationStateBudgetTransferController.js';
import { createState, deleteState, updateState } from '../controllers/simulationStateController.js';
import { getStateUprising, launchStateUprising } from '../controllers/simulationUprisingController.js';
import {
  getIndependenceCrises,
  postDeclareIndependence,
  postFormRepublic,
  postIndependenceResponse,
  postTransferTerritory
} from '../controllers/simulationIndependenceController.js';
import {
  getArmyBudgets, getStateFinances, postArmyBudgetShares, postArmyBudgetTransfer, postDebtEarlyRepayment, postStateBudgetTransfer, putConfederationContributions, putStateBudgetShares
} from '../controllers/simulationStateFinanceController.js';
import {
  getConfederationMembership, postAdmitConfederationMember
} from '../controllers/confederationMembershipController.js';
import { createSimulationMap, getSimulationMap } from '../controllers/simulationMapController.js';
import {
  createCityFactory,
  getSimulationCity,
  getSimulationEconomy,
  getSimulationFactories,
  getSimulationStateEconomy,
  investInCityInfrastructure,
  investInFactory,
  investInStateFactories,
  investInStateInfrastructure,
  renameCity,
  renameFactory,
  setCityAsCapital,
  setStateCapital
} from '../controllers/simulationEconomyController.js';
import { postFoundCity } from '../controllers/simulationCityFoundController.js';
import { getIndustryStatistics, getSimulationStatistics } from '../controllers/simulationStatisticsController.js';
import { getChronicleByTurn, getLatestChronicle, listChronicle } from '../controllers/simulationChronicleController.js';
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
  updateWar
} from '../controllers/simulationWarController.js';
import { concludeBattle, getBattleDetail, withdrawBattleUnits } from '../controllers/simulationBattleController.js';
import { getAirBases, getBattleRules, patchBattle, postAirBase, putBattleRules } from '../controllers/simulationContactBattleController.js';

const simulationRoutes = Router();

simulationRoutes.get('/', listSimulations);
simulationRoutes.post('/', createSimulation);
simulationRoutes.use('/:simulationId', multiplayerGate);
simulationRoutes.use('/:simulationId/multiplayer', multiplayerRoutes);
simulationRoutes.delete('/:simulationId', deleteSimulation);
simulationRoutes.get('/:simulationId/next-turn/battle-preview', getNextTurnBattlePreview);
simulationRoutes.post('/:simulationId/next-turn', executeNextTurn);
simulationRoutes.get('/:simulationId/map', getSimulationMap);
simulationRoutes.post('/:simulationId/map', createSimulationMap);
simulationRoutes.get('/:simulationId/economy', getSimulationEconomy);
simulationRoutes.get('/:simulationId/cities/:cityId', getSimulationCity);
simulationRoutes.patch('/:simulationId/cities/:cityId', renameCity);
simulationRoutes.post('/:simulationId/cities/:cityId/capital', setCityAsCapital);
simulationRoutes.post('/:simulationId/cities/:cityId/infrastructure', investInCityInfrastructure);
simulationRoutes.post('/:simulationId/cities/:cityId/factories', createCityFactory);
simulationRoutes.patch('/:simulationId/cities/:cityId/factories/:factoryId', renameFactory);
simulationRoutes.post('/:simulationId/cities/:cityId/factories/:factoryId/invest', investInFactory);simulationRoutes.get('/:simulationId/factories', getSimulationFactories);
simulationRoutes.get('/:simulationId/chronicle/editions', listChronicle);
simulationRoutes.get('/:simulationId/chronicle/editions/latest', getLatestChronicle);
simulationRoutes.get('/:simulationId/chronicle/editions/:turnNumber', getChronicleByTurn);
simulationRoutes.get('/:simulationId/statistics', getSimulationStatistics);
simulationRoutes.get('/:simulationId/statistics/industry', getIndustryStatistics);
simulationRoutes.get('/:simulationId/states/:stateId/economy', getSimulationStateEconomy);
simulationRoutes.get('/:simulationId/states/:stateId/finances', getStateFinances);
simulationRoutes.put('/:simulationId/states/:stateId/confederation-contributions', putConfederationContributions);
simulationRoutes.get('/:simulationId/states/:stateId/confederation-members', getConfederationMembership);
simulationRoutes.post('/:simulationId/states/:stateId/confederation-members', postAdmitConfederationMember);
simulationRoutes.post('/:simulationId/states/:stateId/budget-shares', putStateBudgetShares);
simulationRoutes.post('/:simulationId/states/:stateId/budget-pots/transfer', postStateBudgetTransfer);
simulationRoutes.post('/:simulationId/states/:stateId/debts/repay', postDebtEarlyRepayment);
simulationRoutes.get('/:simulationId/states/:stateId/army-budgets', getArmyBudgets);
simulationRoutes.post('/:simulationId/states/:stateId/army-budgets/shares', postArmyBudgetShares);
simulationRoutes.post('/:simulationId/states/:stateId/army-budgets/transfer', postArmyBudgetTransfer);
simulationRoutes.post('/:simulationId/states/:stateId/cities', postFoundCity);
simulationRoutes.post('/:simulationId/states/:stateId/capital', setStateCapital);
simulationRoutes.post('/:simulationId/states/:stateId/infrastructure', investInStateInfrastructure);
simulationRoutes.post('/:simulationId/states/:stateId/factories/invest', investInStateFactories);
simulationRoutes.get('/:simulationId/states/:stateId/uprising', getStateUprising);
simulationRoutes.post('/:simulationId/states/:stateId/uprising', launchStateUprising);
simulationRoutes.post('/:simulationId/states/:stateId/declare-independence', postDeclareIndependence);
simulationRoutes.get('/:simulationId/states/:stateId/independence-crises', getIndependenceCrises);
simulationRoutes.post('/:simulationId/independence-crises/:crisisId/respond', postIndependenceResponse);
simulationRoutes.post('/:simulationId/states/:stateId/form-republic', postFormRepublic);
simulationRoutes.post('/:simulationId/states/:stateId/transfer-territory', postTransferTerritory);
simulationRoutes.post('/:simulationId/states', createState);
simulationRoutes.patch('/:simulationId/states/:stateId', updateState);
simulationRoutes.delete('/:simulationId/states/:stateId', deleteState);
simulationRoutes.post('/:simulationId/state-budget-transfers', consentInterceptor('budget_transfer'), createStateBudgetTransfer);
simulationRoutes.post('/:simulationId/armies', createArmy);
simulationRoutes.get('/:simulationId/armies/:armyId', getArmy);
simulationRoutes.delete('/:simulationId/armies/:armyId', deleteArmy);
simulationRoutes.post('/:simulationId/armies/:armyId/groups', createArmyGroup);
simulationRoutes.patch('/:simulationId/armies/:armyId/groups/:groupId', updateArmyGroup);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/convert', convertArmyGroupType);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/formation', setArmyGroupFormation);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/disband', disbandArmyUnit);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/refill', refillArmyGroup);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/upgrade-from-reserve', upgradeArmyGroup);
simulationRoutes.put('/:simulationId/armies/:armyId/groups/:groupId/elite', setArmyGroupEliteLevel);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/pull-from-less-elite', pullArmyGroupFromLessElite);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/order', postGroupOrder);
simulationRoutes.delete('/:simulationId/armies/:armyId/groups/:groupId/order', deleteGroupOrder);
simulationRoutes.patch('/:simulationId/armies/:armyId/base-city', patchArmyBaseCity);
simulationRoutes.patch('/:simulationId/armies/:armyId/name', renameArmy);
// Bitke susreta i vazduhoplovne baze (REQ-SW-353, REQ-SW-357, REQ-SW-358).
simulationRoutes.get('/:simulationId/battle-rules', getBattleRules);
simulationRoutes.put('/:simulationId/battle-rules', putBattleRules);
simulationRoutes.get('/:simulationId/air-bases', getAirBases);
simulationRoutes.post('/:simulationId/air-bases', postAirBase);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/transfer-to-army', transferArmyGroupToArmy);
simulationRoutes.delete('/:simulationId/armies/:armyId/groups/:groupId', deleteArmyGroup);
simulationRoutes.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/modernize', modernizeArmyWeaponStack);
simulationRoutes.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer', transferArmyWeaponStack);
simulationRoutes.post(
  '/:simulationId/armies/:armyId/weapon-stacks/transfer-to-army',
  transferArmyWeaponStacksToArmy
);
simulationRoutes.post(
  '/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer-to-army',
  transferArmyWeaponStackToArmy
);
simulationRoutes.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/retire', retireArmyWeaponStack);
simulationRoutes.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/sell', sellArmyWeaponStack);
simulationRoutes.get('/:simulationId/weapon-modernization-presets', listWeaponModernizationPresets);
simulationRoutes.post('/:simulationId/market-weapons/price-preview', previewMarketPrice);
simulationRoutes.use('/:simulationId/companies', companyRoutes);
simulationRoutes.use('/:simulationId', procurementRoutes);
simulationRoutes.use('/:simulationId', educationRoutes);
simulationRoutes.use('/:simulationId', diplomacyRoutes);
simulationRoutes.use('/:simulationId', governmentRoutes);
simulationRoutes.use('/:simulationId', generalRoutes);
simulationRoutes.get('/:simulationId/wars', listWars);
simulationRoutes.post('/:simulationId/wars', createWar);
simulationRoutes.get('/:simulationId/wars/:warId', getWarDetail);
simulationRoutes.patch('/:simulationId/wars/:warId', updateWar);
simulationRoutes.post('/:simulationId/wars/:warId/participants', consentInterceptor('war_participants'), addWarParticipants);
simulationRoutes.post('/:simulationId/wars/:warId/peace-agreements', consentInterceptor('peace_agreement'), createPeaceAgreement);
simulationRoutes.get('/:simulationId/wars/:warId/battles/:battleId', getBattleDetail);
simulationRoutes.patch('/:simulationId/wars/:warId/battles/:battleId', patchBattle);
simulationRoutes.post('/:simulationId/wars/:warId/battles/:battleId/withdrawals', withdrawBattleUnits);
simulationRoutes.post('/:simulationId/wars/:warId/battles/:battleId/conclude', concludeBattle);
simulationRoutes.post('/:simulationId/un/membership-requests', createUnMembershipRequestController);
simulationRoutes.post('/:simulationId/un/membership-requests/:requestId/votes', voteUnMembershipRequestController);
simulationRoutes.post('/:simulationId/un/membership-requests/:requestId/close', closeUnMembershipRequestController);
simulationRoutes.delete('/:simulationId/un/members/:stateId', endUnMembershipController);
simulationRoutes.post('/:simulationId/un/resolutions', createUnResolutionController);
simulationRoutes.post('/:simulationId/un/resolutions/:resolutionId/votes', voteUnResolutionController);
simulationRoutes.post('/:simulationId/un/resolutions/:resolutionId/close', closeUnResolutionController);
simulationRoutes.post('/:simulationId/un/transfers', createUnBudgetTransferController);
simulationRoutes.post('/:simulationId/un/armies', createUnArmyController);
simulationRoutes.post('/:simulationId/un/peacekeeping/contribute', contributePeacekeepingController);
simulationRoutes.post('/:simulationId/un/imf-loans', createUnImfLoanController);
simulationRoutes.post('/:simulationId/un/imf-loans/:loanId/withdraw', withdrawUnImfLoanController);
simulationRoutes.get('/:simulationId', getSimulation);

export default simulationRoutes;
