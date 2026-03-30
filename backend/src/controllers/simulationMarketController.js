import { createSimulationMarketWeaponRecord } from '../services/simulationMarketService.js';

function resolveStatusCode(message) {
  if (message === 'Simulacija nije pronadjena.') {
    return 404;
  }

  return 400;
}

async function createMarketWeapon(request, response) {
  try {
    const simulation = await createSimulationMarketWeaponRecord(request.params.simulationId, request.body);
    response.status(201).json({
      data: simulation
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

export { createMarketWeapon };
