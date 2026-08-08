import { Router } from 'express';
import {
  createSimulation,
  deleteSimulation,
  executeNextTurn,
  getSimulation,
  listSimulations
} from '../controllers/simulationController.js';
import {
  createArmy,
  createArmyWeaponStack,
  getArmy,
  modernizeArmyWeaponStack,
  retireArmyWeaponStack,
  transferArmyWeaponStack
} from '../controllers/simulationArmyController.js';
import {
  convertArmyGroupType,
  createArmyGroup,
  deleteArmyGroup,
  updateArmyGroup
} from '../controllers/simulationArmyGroupController.js';
import {
  createMarketWeapon,
  updateMarketBot,
  withdrawMarketWeapon
} from '../controllers/simulationMarketController.js';
import { listWeaponModernizationPresets } from '../controllers/simulationWeaponModernizationPresetController.js';
import { createStateBudgetTransfer } from '../controllers/simulationStateBudgetTransferController.js';
import { createState, deleteState, updateState } from '../controllers/simulationStateController.js';
import {
  createUnArmyController,
  createUnBudgetTransferController,
  createUnImfLoanController,
  createUnMembershipRequestController,
  createUnResolutionController,
  voteUnMembershipRequestController,
  voteUnResolutionController
} from '../controllers/simulationUnController.js';

const simulationRoutes = Router();

simulationRoutes.get('/', listSimulations);
simulationRoutes.post('/', createSimulation);
simulationRoutes.delete('/:simulationId', deleteSimulation);
simulationRoutes.post('/:simulationId/next-turn', executeNextTurn);
simulationRoutes.post('/:simulationId/states', createState);
simulationRoutes.patch('/:simulationId/states/:stateId', updateState);
simulationRoutes.delete('/:simulationId/states/:stateId', deleteState);
simulationRoutes.post('/:simulationId/state-budget-transfers', createStateBudgetTransfer);
simulationRoutes.post('/:simulationId/armies', createArmy);
simulationRoutes.get('/:simulationId/armies/:armyId', getArmy);
simulationRoutes.post('/:simulationId/armies/:armyId/groups', createArmyGroup);
simulationRoutes.patch('/:simulationId/armies/:armyId/groups/:groupId', updateArmyGroup);
simulationRoutes.post('/:simulationId/armies/:armyId/groups/:groupId/convert', convertArmyGroupType);
simulationRoutes.delete('/:simulationId/armies/:armyId/groups/:groupId', deleteArmyGroup);
simulationRoutes.post('/:simulationId/armies/:armyId/weapon-stacks', createArmyWeaponStack);
simulationRoutes.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/modernize', modernizeArmyWeaponStack);
simulationRoutes.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer', transferArmyWeaponStack);
simulationRoutes.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/retire', retireArmyWeaponStack);
simulationRoutes.get('/:simulationId/weapon-modernization-presets', listWeaponModernizationPresets);
simulationRoutes.post('/:simulationId/market-weapons', createMarketWeapon);
simulationRoutes.patch('/:simulationId/market-weapons/:marketWeaponId/withdraw', withdrawMarketWeapon);
simulationRoutes.patch('/:simulationId/market-bot', updateMarketBot);
simulationRoutes.post('/:simulationId/un/membership-requests', createUnMembershipRequestController);
simulationRoutes.post('/:simulationId/un/membership-requests/:requestId/votes', voteUnMembershipRequestController);
simulationRoutes.post('/:simulationId/un/resolutions', createUnResolutionController);
simulationRoutes.post('/:simulationId/un/resolutions/:resolutionId/votes', voteUnResolutionController);
simulationRoutes.post('/:simulationId/un/transfers', createUnBudgetTransferController);
simulationRoutes.post('/:simulationId/un/armies', createUnArmyController);
simulationRoutes.post('/:simulationId/un/imf-loans', createUnImfLoanController);
simulationRoutes.get('/:simulationId', getSimulation);

export default simulationRoutes;
