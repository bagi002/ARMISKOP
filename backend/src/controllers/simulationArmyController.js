import { createSimulationArmyRecord, getSimulationArmyRecordById } from '../services/simulationArmyService.js';

function resolveStatusCode(message) {
  if (message === 'Simulacija nije pronadjena.' || message === 'Vojska nije pronadjena u ovoj simulaciji.') {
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

export { createArmy, getArmy };
