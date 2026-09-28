import { Router } from 'express';
import {
  createSimulation,
  deleteSimulation,
  getSimulation,
  listSimulations
} from '../controllers/simulationController.js';
import { executeNextTurn, getNextTurnBattlePreview } from '../controllers/simulationNextTurnController.js';
import {
  createArmy,
  createArmyWeaponStack,
  deleteArmy,
  getArmy,
  modernizeArmyWeaponStack,
  retireArmyWeaponStack,
  sellArmyWeaponStack,
  transferArmyWeaponStack
} from '../controllers/simulationArmyController.js';
import {
  convertArmyGroupType,
  createArmyGroup,
  deleteArmyGroup,
  updateArmyGroup
} from '../controllers/simulationArmyGroupController.js';
import {
  transferArmyGroupToArmy,
  transferArmyWeaponStacksToArmy,
  transferArmyWeaponStackToArmy
} from '../controllers/simulationArmyCrossTransferController.js';
import {
  createMarketWeapon,
  previewMarketPrice,
  refreshMarketBot,
  updateMarketBot,
  withdrawMarketWeapon
} from '../controllers/simulationMarketController.js';
import { listWeaponModernizationPresets } from '../controllers/simulationWeaponModernizationPresetController.js';
import { createStateBudgetTransfer } from '../controllers/simulationStateBudgetTransferController.js';
import { createState, deleteState, updateState } from '../controllers/simulationStateController.js';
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
import { getSimulationStatistics } from '../controllers/simulationStatisticsController.js';
import {
  closeUnMembershipRequestController,
  closeUnResolutionController,
  createUnArmyController,
  createUnBudgetTransferController,
  createUnImfLoanController,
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
import {
  addBattleReinforcements,
  concludeBattle,
  createBattle,
  getBattleDetail,
  withdrawBattleUnits
} from '../controllers/simulationBattleController.js';

const simulationRoutes = Router();

simulationRoutes.get('/', listSimulations);
simulationRoutes.post('/', createSimulation);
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
simulationRoutes.post('/:simulationId/cities/:cityId/factories/:factoryId/invest', investInFactory);
simulationRoutes.get('/:simulationId/factories', getSimulationFactories);
simulationRoutes.get('/:simulationId/statistics', getSimulationStatistics);
simulationRoutes.get('/:simulationId/states/:stateId/economy', getSimulationStateEconomy);
simulationRoutes.post('/:simulationId/states/:stateId/capital', setStateCapital);
simulationRoutes.post('/:simulationId/states/:stateId/infrastructure', investInStateInfrastructure);
simulationRoutes.post('/:simulationId/states/:stateId/factories/invest', investInStateFactories);
simulationRoutes.post('/:simulationId/states', createState);
simulationRoutes.patch('/:simulationId/states/:stateId', updateState);
simulationRoutes.delete('/:simulationId/states/:stateId', deleteState);
simulationRoutes.post('/:simulationId/state-budget-transfers', createStateBudgetTransfer);
simulationRoutes.post('/:simulationId/armies', createArmy);
simulationRoutes.get('/:simulationId/armies/:armyId', getArmy);
simulationRoutes.delete('/:simulationId/armies/:armyId', deleteArmy);
simulationRoutes.post('/:simulationId/armies/:armyId/groups', createArmyGroup);
simulationRoutes.patch('/:simulationId/armies/:armyId/groups/:groupId', updateArmyGroup);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/convert', convertArmyGroupType);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/transfer-to-army', transferArmyGroupToArmy);
simulationRoutes.delete('/:simulationId/armies/:armyId/groups/:groupId', deleteArmyGroup);
simulationRoutes.post('/:simulationId/armies/:armyId/weapon-stacks', createArmyWeaponStack);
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
simulationRoutes.post('/:simulationId/market-weapons', createMarketWeapon);
simulationRoutes.patch('/:simulationId/market-weapons/:marketWeaponId/withdraw', withdrawMarketWeapon);
simulationRoutes.patch('/:simulationId/market-bot', updateMarketBot);
simulationRoutes.post('/:simulationId/market-bot/refresh', refreshMarketBot);
simulationRoutes.get('/:simulationId/wars', listWars);
simulationRoutes.post('/:simulationId/wars', createWar);
simulationRoutes.get('/:simulationId/wars/:warId', getWarDetail);
simulationRoutes.patch('/:simulationId/wars/:warId', updateWar);
simulationRoutes.post('/:simulationId/wars/:warId/participants', addWarParticipants);
simulationRoutes.post('/:simulationId/wars/:warId/peace-agreements', createPeaceAgreement);
simulationRoutes.post('/:simulationId/wars/:warId/battles', createBattle);
simulationRoutes.get('/:simulationId/wars/:warId/battles/:battleId', getBattleDetail);
simulationRoutes.post('/:simulationId/wars/:warId/battles/:battleId/reinforcements', addBattleReinforcements);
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
simulationRoutes.post('/:simulationId/un/imf-loans', createUnImfLoanController);
simulationRoutes.get('/:simulationId', getSimulation);

export default simulationRoutes;
