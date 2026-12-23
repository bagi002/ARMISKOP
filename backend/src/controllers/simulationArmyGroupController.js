import {
  convertSimulationArmyGroupTypeRecord,
  createSimulationArmyGroupRecord,
  createSimulationArmyGroupsBulkRecord,
  deleteSimulationArmyGroupRecord,
  disbandSimulationArmyUnitRecord,
  refillSimulationArmyGroupRecord,
  setSimulationArmyGroupFormationRecord,
  updateSimulationArmyGroupRecord,
  upgradeSimulationArmyGroupRecord
} from '../services/simulationArmyStructureService.js';
import { resolveStatusCode } from './simulationArmyControllerShared.js';

async function createArmyGroup(request, response) {
  try {
    const army = await createSimulationArmyGroupRecord(request.params.simulationId, request.params.armyId, request.body);
    response.status(201).json({
      data: army
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message,
      code: error.code
    });
  }
}

async function createArmyGroupsBulk(request, response) {
  try {
    const army = await createSimulationArmyGroupsBulkRecord(request.params.simulationId, request.params.armyId, request.body);
    response.status(201).json({ data: army });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({ message: error.message, code: error.code });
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
      message: error.message,
      code: error.code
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
      message: error.message,
      code: error.code
    });
  }
}

async function disbandArmyUnit(request, response) {
  try {
    const result = await disbandSimulationArmyUnitRecord(
      request.params.simulationId,
      request.params.armyId,
      request.params.groupId
    );
    response.status(200).json({
      data: result.army,
      meta: { weaponsMoved: result.weaponsMoved, personnelReleased: result.personnelReleased }
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message,
      code: error.code
    });
  }
}

async function convertArmyGroupType(request, response) {
  try {
    const army = await convertSimulationArmyGroupTypeRecord(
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

async function setArmyGroupFormation(request, response) {
  try {
    const army = await setSimulationArmyGroupFormationRecord(
      request.params.simulationId,
      request.params.armyId,
      request.params.groupId,
      request.body
    );
    response.status(200).json({ data: army });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({ message: error.message });
  }
}

async function refillArmyGroup(request, response) {
  try {
    const army = await refillSimulationArmyGroupRecord(request.params.simulationId, request.params.armyId, request.params.groupId, request.body);
    response.status(200).json({ data: army });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({ message: error.message });
  }
}

async function upgradeArmyGroup(request, response) {
  try {
    const army = await upgradeSimulationArmyGroupRecord(request.params.simulationId, request.params.armyId, request.params.groupId, request.body);
    response.status(200).json({ data: army });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({ message: error.message });
  }
}

export {
  convertArmyGroupType,
  createArmyGroup,
  createArmyGroupsBulk,
  deleteArmyGroup,
  disbandArmyUnit,
  refillArmyGroup,
  setArmyGroupFormation,
  updateArmyGroup,
  upgradeArmyGroup
};
