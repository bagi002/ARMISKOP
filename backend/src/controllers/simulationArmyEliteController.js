import {
  pullSimulationArmyGroupFromLessElite,
  resortSimulationArmyByElite,
  setSimulationArmyGroupEliteLevel
} from '../repositories/simulationArmyEliteSwapRepository.js';
import { parsePositiveInteger } from '../services/simulationArmyStructureValidation.js';
import { resolveStatusCode } from './simulationArmyControllerShared.js';

// Elitnost jedinice i zamjena naoruzanja iz manje elitnih jedinica (REQ-SW-489).
function parseGroupParams(params) {
  return [
    parsePositiveInteger(params.simulationId, 'ID simulacije'),
    parsePositiveInteger(params.armyId, 'ID vojske'),
    parsePositiveInteger(params.groupId, 'ID grupe')
  ];
}

async function setArmyGroupEliteLevel(request, response) {
  try {
    const army = await setSimulationArmyGroupEliteLevel(...parseGroupParams(request.params), request.body?.eliteLevel);
    response.status(200).json({ data: army });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({ message: error.message });
  }
}

async function pullArmyGroupFromLessElite(request, response) {
  try {
    const army = await pullSimulationArmyGroupFromLessElite(...parseGroupParams(request.params));
    response.status(200).json({ data: army });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({ message: error.message });
  }
}

async function resortArmyByElite(request, response) {
  try {
    const army = await resortSimulationArmyByElite(
      parsePositiveInteger(request.params.simulationId, 'ID simulacije'),
      parsePositiveInteger(request.params.armyId, 'ID vojske')
    );
    response.status(200).json({ data: army });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({ message: error.message });
  }
}

export { pullArmyGroupFromLessElite, resortArmyByElite, setArmyGroupEliteLevel };
