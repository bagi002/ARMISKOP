import { consolidateSimulationArmyWeapons } from '../repositories/simulationArmyWeaponConsolidationRepository.js';
import { parsePositiveInteger } from '../services/simulationArmyStructureValidation.js';
import { resolveStatusCode } from './simulationArmyControllerShared.js';

// Grupisanje naoruzanja po tipu (REQ-SW-895): jedinica, holding (groupId) ili cijela vojska (bez groupId).
async function consolidateArmyWeapons(request, response) {
  try {
    const simulationId = parsePositiveInteger(request.params.simulationId, 'ID simulacije');
    const armyId = parsePositiveInteger(request.params.armyId, 'ID vojske');
    const groupId = request.params.groupId === undefined ? null : parsePositiveInteger(request.params.groupId, 'ID grupe');
    const { army, summary } = await consolidateSimulationArmyWeapons(simulationId, armyId, groupId);
    response.status(200).json({ data: army, summary });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({ message: error.message });
  }
}

export { consolidateArmyWeapons };
