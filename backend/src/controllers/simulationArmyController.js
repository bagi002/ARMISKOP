import { createSimulationArmyRecord, getSimulationArmyRecordById } from '../services/simulationArmyService.js';
import {
  createSimulationArmyGroupRecord,
  createSimulationArmyWeaponStackRecord,
  deleteSimulationArmyGroupRecord,
  modernizeSimulationArmyWeaponStackRecord,
  retireSimulationArmyWeaponStackRecord,
  transferSimulationArmyWeaponStackRecord,
  updateSimulationArmyGroupRecord
} from '../services/simulationArmyStructureService.js';

function resolveStatusCode(message) {
  if (
    message === 'Simulacija nije pronadjena.' ||
    message === 'Vojska nije pronadjena u ovoj simulaciji.' ||
    message === 'Drzava ove vojske nije pronadjena u simulaciji.' ||
    message === 'Grupa nije pronadjena u izabranoj vojsci.' ||
    message === 'Stack naoruzanja nije pronadjen u izabranoj vojsci.' ||
    message === 'Trazeno naoruzanje sa marketa nije pronadjeno.'
  ) {
    return 404;
  }

  return 400;
}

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

async function createArmyGroup(request, response) {
  try {
    const army = await createSimulationArmyGroupRecord(request.params.simulationId, request.params.armyId, request.body);
    response.status(201).json({
      data: army
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

async function updateArmyGroup(request, response) {
  try {
    const army = await updateSimulationArmyGroupRecord(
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
      message: error.message
    });
  }
}

async function deleteArmyGroup(request, response) {
  try {
    const army = await deleteSimulationArmyGroupRecord(
      request.params.simulationId,
      request.params.armyId,
      request.params.groupId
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
  createArmyGroup,
  createArmyWeaponStack,
  deleteArmyGroup,
  getArmy,
  modernizeArmyWeaponStack,
  retireArmyWeaponStack,
  transferArmyWeaponStack,
  updateArmyGroup
};
