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
  createArmyGroupsBulk,
  deleteArmyGroup,
  disbandArmyUnit,
  refillArmyGroup,
  setArmyGroupFormation,
  updateArmyGroup,
  upgradeArmyGroup
} from '../controllers/simulationArmyGroupController.js';
import { runArmyGroupBatch } from '../controllers/simulationArmyGroupBatchController.js';
import { consolidateArmyWeapons } from '../controllers/simulationArmyConsolidateController.js';
import { pullArmyGroupFromLessElite, resortArmyByElite, setArmyGroupEliteLevel } from '../controllers/simulationArmyEliteController.js';
import {
  transferArmyGroupToArmy,
  transferArmyWeaponStacksToArmy,
  transferArmyWeaponStackToArmy
} from '../controllers/simulationArmyCrossTransferController.js';
import { deleteGroupOrder, getGroupOrderPreview, patchArmyBaseCity, postGroupOrder } from '../controllers/simulationMovementController.js';
import { previewMarketPrice } from '../controllers/simulationMarketController.js';
import { listWeaponModernizationPresets } from '../controllers/simulationWeaponModernizationPresetController.js';
import { getAirBases, getBattleRules, postAirBase, putBattleRules } from '../controllers/simulationContactBattleController.js';

function registerSimulationArmyRoutes(router) {
  router.post('/:simulationId/armies', createArmy);
  router.get('/:simulationId/armies/:armyId', getArmy);
  router.delete('/:simulationId/armies/:armyId', deleteArmy);
  router.post('/:simulationId/armies/:armyId/groups', createArmyGroup);
  router.post('/:simulationId/armies/:armyId/groups/bulk', createArmyGroupsBulk);
  // Radnje nad vise izabranih jedinica i formacija (REQ-SW-1360).
  router.post('/:simulationId/armies/:armyId/groups/batch', runArmyGroupBatch);
  router.patch('/:simulationId/armies/:armyId/groups/:groupId', updateArmyGroup);
  router.post('/:simulationId/armies/:armyId/groups/:groupId/convert', convertArmyGroupType);
  router.post('/:simulationId/armies/:armyId/groups/:groupId/formation', setArmyGroupFormation);
  router.post('/:simulationId/armies/:armyId/groups/:groupId/disband', disbandArmyUnit);
  router.post('/:simulationId/armies/:armyId/groups/:groupId/refill', refillArmyGroup);
  router.post('/:simulationId/armies/:armyId/groups/:groupId/upgrade-from-reserve', upgradeArmyGroup);
  router.put('/:simulationId/armies/:armyId/groups/:groupId/elite', setArmyGroupEliteLevel);
  router.post('/:simulationId/armies/:armyId/groups/:groupId/pull-from-less-elite', pullArmyGroupFromLessElite);
  router.post('/:simulationId/armies/:armyId/consolidate-weapons', consolidateArmyWeapons);
  router.post('/:simulationId/armies/:armyId/groups/:groupId/consolidate-weapons', consolidateArmyWeapons);
  router.post('/:simulationId/armies/:armyId/resort-by-elite', resortArmyByElite);
  router.get('/:simulationId/armies/:armyId/groups/:groupId/order-preview', getGroupOrderPreview);
  router.post('/:simulationId/armies/:armyId/groups/:groupId/order', postGroupOrder);
  router.delete('/:simulationId/armies/:armyId/groups/:groupId/order', deleteGroupOrder);
  router.patch('/:simulationId/armies/:armyId/base-city', patchArmyBaseCity);
  router.patch('/:simulationId/armies/:armyId/name', renameArmy);
  // Bitke susreta i vazduhoplovne baze (REQ-SW-353, REQ-SW-357, REQ-SW-358).
  router.get('/:simulationId/battle-rules', getBattleRules);
  router.put('/:simulationId/battle-rules', putBattleRules);
  router.get('/:simulationId/air-bases', getAirBases);
  router.post('/:simulationId/air-bases', postAirBase);
  router.post('/:simulationId/armies/:armyId/groups/:groupId/transfer-to-army', transferArmyGroupToArmy);
  router.delete('/:simulationId/armies/:armyId/groups/:groupId', deleteArmyGroup);
  router.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/modernize', modernizeArmyWeaponStack);
  router.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer', transferArmyWeaponStack);
  router.post(
    '/:simulationId/armies/:armyId/weapon-stacks/transfer-to-army',
    transferArmyWeaponStacksToArmy
  );
  router.post(
    '/:simulationId/armies/:armyId/weapon-stacks/:stackId/transfer-to-army',
    transferArmyWeaponStackToArmy
  );
  router.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/retire', retireArmyWeaponStack);
  router.post('/:simulationId/armies/:armyId/weapon-stacks/:stackId/sell', sellArmyWeaponStack);
  router.get('/:simulationId/weapon-modernization-presets', listWeaponModernizationPresets);
  router.post('/:simulationId/market-weapons/price-preview', previewMarketPrice);
}

export { registerSimulationArmyRoutes };
