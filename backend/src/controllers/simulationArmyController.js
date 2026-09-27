import {
  createSimulationArmyRecord,
  deleteSimulationArmyRecord,
  getSimulationArmyRecordById
} from '../services/simulationArmyService.js';
import {
  createSimulationArmyWeaponStackRecord,
  modernizeSimulationArmyWeaponStackRecord,
  retireSimulationArmyWeaponStackRecord,
  transferSimulationArmyWeaponStackRecord
} from '../services/simulationArmyStructureService.js';
import { sellSimulationArmyWeaponStackRecord } from '../services/simulationArmyWeaponSaleService.js';
import { resolveStatusCode } from './simulationArmyControllerShared.js';

async function createArmy(request, response) {
  try {
    const simulation = await createSimulationArmyRecord(request.params.simulationId, request.body);
    response.status(201).json({
      data: simulation
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

async function getArmy(request, response) {
  try {
    const army = await getSimulationArmyRecordById(request.params.simulationId, request.params.armyId);
    response.status(200).json({
      data: army
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

async function deleteArmy(request, response) {
  try {
    const simulation = await deleteSimulationArmyRecord(request.params.simulationId, request.params.armyId);
    response.status(200).json({
      data: simulation
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

async function createArmyWeaponStack(request, response) {
  try {
    const army = await createSimulationArmyWeaponStackRecord(request.params.simulationId, request.params.armyId, request.body);
    response.status(201).json({
      data: army
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

async function transferArmyWeaponStack(request, response) {
  try {
    const army = await transferSimulationArmyWeaponStackRecord(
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
      message: error.message
    });
  }
}

async function retireArmyWeaponStack(request, response) {
  try {
    const army = await retireSimulationArmyWeaponStackRecord(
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
      message: error.message
    });
  }
}

async function sellArmyWeaponStack(request, response) {
  try {
    const army = await sellSimulationArmyWeaponStackRecord(
      request.params.simulationId,
      request.params.armyId,
      request.params.stackId,
      request.body
    );

    response.status(200).json({ data: army });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({ message: error.message });
  }
}

async function modernizeArmyWeaponStack(request, response) {
  try {
    const army = await modernizeSimulationArmyWeaponStackRecord(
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
      message: error.message
    });
  }
}

export {
  createArmy,
  createArmyWeaponStack,
  deleteArmy,
  getArmy,
  modernizeArmyWeaponStack,
  retireArmyWeaponStack,
  sellArmyWeaponStack,
  transferArmyWeaponStack
};
