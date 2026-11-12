import {
  transferSimulationArmyGroupToArmyRecord,
  transferSimulationArmyWeaponStacksToArmyRecord,
  transferSimulationArmyWeaponStackToArmyRecord
} from '../services/simulationArmyCrossTransferService.js';
import { resolveStatusCode } from './simulationArmyControllerShared.js';

async function transferArmyWeaponStackToArmy(request, response) {
  try {
    const army = await transferSimulationArmyWeaponStackToArmyRecord(
      request.params.simulationId,
      request.params.armyId,
      request.params.stackId,
      request.body
    );

    response.status(200).json({
      data: army
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message,
      code: error.code
    });
  }
}

async function transferArmyWeaponStacksToArmy(request, response) {
  try {
    const army = await transferSimulationArmyWeaponStacksToArmyRecord(
      request.params.simulationId,
      request.params.armyId,
      request.body
    );

    response.status(200).json({
      data: army
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message,
      code: error.code
    });
  }
}

async function transferArmyGroupToArmy(request, response) {
  try {
    const army = await transferSimulationArmyGroupToArmyRecord(
      request.params.simulationId,
      request.params.armyId,
      request.params.groupId,
      request.body
    );

    response.status(200).json({
      data: army
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message,
      code: error.code
    });
  }
}

export { transferArmyGroupToArmy, transferArmyWeaponStacksToArmy, transferArmyWeaponStackToArmy };
