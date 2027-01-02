import { Router } from 'express';
import {
  createSimulation,
  deleteSimulation,
  getSimulation,
  listSimulations
} from '../controllers/simulationController.js';
import { executeNextTurn, getNextTurnBattlePreview } from '../controllers/simulationNextTurnController.js';
import companyRoutes from './companyRoutes.js';
import multiplayerRoutes from './multiplayerRoutes.js';
import { absorbedStateGuard } from '../middleware/absorbedStateGuard.js';
import { alliedDeploymentGuard } from '../middleware/alliedDeploymentGuard.js';
import { multiplayerGate } from '../middleware/multiplayerGate.js';
import diplomacyRoutes from './diplomacyRoutes.js';
import governmentRoutes from './governmentRoutes.js';
import generalRoutes from './generalRoutes.js';
import { consentInterceptor } from '../controllers/simulationMultiplayerController.js';
import procurementRoutes from './procurementRoutes.js';
import educationRoutes from './educationRoutes.js';
import scienceRoutes from './scienceRoutes.js';
import { createStateBudgetTransfer } from '../controllers/simulationStateBudgetTransferController.js';
import { createState, deleteState, updateState } from '../controllers/simulationStateController.js';
import { postConvertToConfederation } from '../controllers/simulationConvertConfederationController.js';
import { getDissolution, postDissolution } from '../controllers/confederationDissolutionController.js';
import { getStateUprising, launchStateUprising } from '../controllers/simulationUprisingController.js';
import {
  getIndependenceCrises, getIndependenceExitPreview,
  postDeclareIndependence,
  postFormRepublic,
  postIndependenceResponse,
  postTransferTerritory
} from '../controllers/simulationIndependenceController.js';
import {
  getArmyBudgets, getArmyShortages, getStateFinances, postArmyBudgetShares, postArmyBudgetTransfer, postDebtEarlyRepayment, postStateBudgetTransfer, putConfederationContributions, putStateBudgetShares
} from '../controllers/simulationStateFinanceController.js';
import {
  getConfederationBudgetRequests, getMemberBudgetRecommendation, getConfederationMembership, getConfederationRules, postAdmitConfederationMember,
  postConfederationBudgetRequest, postConfederationRightsProposal, putConfederationRules
} from '../controllers/confederationMembershipController.js';
import { createSimulationMap, getSimulationMap } from '../controllers/simulationMapController.js';
import {
  createCityFactory,
  createDevelopmentCompany,
  investInDevelopmentCompany,
  renameCityDevelopmentCompany,
  getSimulationCity,
  getSimulationEconomy,
  getSimulationFactories,
  getSimulationStateEconomy,
  investInCityBirthShare,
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
import { getIndustryStatistics, getSimulationStatistics, getStateIndicators } from '../controllers/simulationStatisticsController.js';
import { getChronicleByTurn, getLatestChronicle, listChronicle, listStateMilestones } from '../controllers/simulationChronicleController.js';
import { registerSimulationArmyRoutes } from './simulationArmyRoutes.js';
import { registerSimulationWarUnRoutes } from './simulationWarUnRoutes.js';
import { registerEmbassyRoutes } from './simulationEmbassyRoutes.js';
import { registerAlliedDeploymentRoutes } from './simulationAlliedDeploymentRoutes.js';
import { registerKinSupportRoutes } from './simulationKinSupportRoutes.js';
import { getStateGuerrilla, postStateGuerrilla } from '../controllers/simulationGuerrillaController.js';

const simulationRoutes = Router();

simulationRoutes.get('/', listSimulations);
simulationRoutes.post('/', createSimulation);
simulationRoutes.use('/:simulationId', multiplayerGate);
simulationRoutes.use('/:simulationId', absorbedStateGuard);
simulationRoutes.use('/:simulationId', alliedDeploymentGuard);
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
simulationRoutes.post('/:simulationId/cities/:cityId/birth-share', investInCityBirthShare);
simulationRoutes.post('/:simulationId/cities/:cityId/factories', createCityFactory);
simulationRoutes.post('/:simulationId/cities/:cityId/development-companies', createDevelopmentCompany);
simulationRoutes.patch('/:simulationId/cities/:cityId/development-companies/:companyId', renameCityDevelopmentCompany);
simulationRoutes.post('/:simulationId/cities/:cityId/development-companies/:companyId/invest', investInDevelopmentCompany);
simulationRoutes.patch('/:simulationId/cities/:cityId/factories/:factoryId', renameFactory);
simulationRoutes.post('/:simulationId/cities/:cityId/factories/:factoryId/invest', investInFactory);simulationRoutes.get('/:simulationId/factories', getSimulationFactories);
simulationRoutes.get('/:simulationId/chronicle/editions', listChronicle);
simulationRoutes.get('/:simulationId/chronicle/editions/latest', getLatestChronicle);
simulationRoutes.get('/:simulationId/chronicle/editions/:turnNumber', getChronicleByTurn);
simulationRoutes.get('/:simulationId/chronicle/states/:stateId/milestones', listStateMilestones);
simulationRoutes.get('/:simulationId/statistics', getSimulationStatistics);
simulationRoutes.get('/:simulationId/statistics/industry', getIndustryStatistics);
simulationRoutes.get('/:simulationId/states/:stateId/indicators', getStateIndicators);
simulationRoutes.get('/:simulationId/states/:stateId/economy', getSimulationStateEconomy);
simulationRoutes.get('/:simulationId/states/:stateId/finances', getStateFinances);
simulationRoutes.put('/:simulationId/states/:stateId/confederation-contributions', putConfederationContributions);
simulationRoutes.get('/:simulationId/states/:stateId/confederation-members', getConfederationMembership);
simulationRoutes.get('/:simulationId/states/:stateId/confederation-rules', getConfederationRules);
simulationRoutes.put('/:simulationId/states/:stateId/confederation-rules', putConfederationRules);
simulationRoutes.get('/:simulationId/states/:stateId/confederation-budget-requests', getConfederationBudgetRequests);
simulationRoutes.post('/:simulationId/states/:stateId/confederation-budget-requests', postConfederationBudgetRequest);
simulationRoutes.get('/:simulationId/states/:stateId/confederation-budget-recommendation', getMemberBudgetRecommendation);
simulationRoutes.post('/:simulationId/states/:stateId/confederation-members', postAdmitConfederationMember);
simulationRoutes.post('/:simulationId/states/:stateId/confederation-rights-proposal', postConfederationRightsProposal);
simulationRoutes.post('/:simulationId/states/:stateId/budget-shares', putStateBudgetShares);
simulationRoutes.post('/:simulationId/states/:stateId/budget-pots/transfer', postStateBudgetTransfer);
simulationRoutes.post('/:simulationId/states/:stateId/debts/repay', postDebtEarlyRepayment);
simulationRoutes.get('/:simulationId/states/:stateId/army-budgets', getArmyBudgets);
simulationRoutes.get('/:simulationId/states/:stateId/army-shortages', getArmyShortages);
simulationRoutes.post('/:simulationId/states/:stateId/army-budgets/shares', postArmyBudgetShares);
simulationRoutes.post('/:simulationId/states/:stateId/army-budgets/transfer', postArmyBudgetTransfer);
simulationRoutes.post('/:simulationId/states/:stateId/cities', postFoundCity);
simulationRoutes.post('/:simulationId/states/:stateId/capital', setStateCapital);
simulationRoutes.post('/:simulationId/states/:stateId/infrastructure', investInStateInfrastructure);
simulationRoutes.post('/:simulationId/states/:stateId/factories/invest', investInStateFactories);
simulationRoutes.get('/:simulationId/states/:stateId/uprising', getStateUprising);
simulationRoutes.post('/:simulationId/states/:stateId/uprising', launchStateUprising);
simulationRoutes.get('/:simulationId/states/:stateId/guerrilla', getStateGuerrilla);
simulationRoutes.post('/:simulationId/states/:stateId/guerrilla', postStateGuerrilla);
registerKinSupportRoutes(simulationRoutes);
registerEmbassyRoutes(simulationRoutes);
registerAlliedDeploymentRoutes(simulationRoutes);
simulationRoutes.post('/:simulationId/states/:stateId/declare-independence', postDeclareIndependence);
simulationRoutes.get('/:simulationId/states/:stateId/independence-crises', getIndependenceCrises);
simulationRoutes.get('/:simulationId/states/:stateId/independence-preview', getIndependenceExitPreview);
simulationRoutes.post('/:simulationId/independence-crises/:crisisId/respond', postIndependenceResponse);
simulationRoutes.post('/:simulationId/states/:stateId/form-republic', postFormRepublic);
simulationRoutes.post('/:simulationId/states/:stateId/transfer-territory', postTransferTerritory);
simulationRoutes.post('/:simulationId/states/:stateId/convert-to-confederation', postConvertToConfederation);
simulationRoutes.get('/:simulationId/states/:stateId/confederation-dissolution', getDissolution);
simulationRoutes.post('/:simulationId/states/:stateId/confederation-dissolution', postDissolution);
simulationRoutes.post('/:simulationId/states', createState);
simulationRoutes.patch('/:simulationId/states/:stateId', updateState);
simulationRoutes.delete('/:simulationId/states/:stateId', deleteState);
simulationRoutes.post('/:simulationId/state-budget-transfers', consentInterceptor('budget_transfer'), createStateBudgetTransfer);
registerSimulationArmyRoutes(simulationRoutes);
simulationRoutes.use('/:simulationId/companies', companyRoutes);
simulationRoutes.use('/:simulationId', procurementRoutes);
simulationRoutes.use('/:simulationId', educationRoutes);
simulationRoutes.use('/:simulationId', scienceRoutes);
simulationRoutes.use('/:simulationId', diplomacyRoutes);
simulationRoutes.use('/:simulationId', governmentRoutes);
simulationRoutes.use('/:simulationId', generalRoutes);
registerSimulationWarUnRoutes(simulationRoutes);
simulationRoutes.get('/:simulationId', getSimulation);

export default simulationRoutes;
