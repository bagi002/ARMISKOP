import {
  createSimulationMarketWeaponRecord,
  withdrawSimulationMarketWeaponRecord
} from '../services/simulationMarketService.js';

function resolveStatusCode(message) {
  if (
    message === 'Simulacija nije pronadjena.' ||
    message === 'Naoruzanje na marketu nije pronadjeno u ovoj simulaciji.'
  ) {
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

async function withdrawMarketWeapon(request, response) {
  try {
    const simulation = await withdrawSimulationMarketWeaponRecord(
      request.params.simulationId,
      request.params.marketWeaponId
    );

    response.status(200).json({
      data: simulation
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

export { createMarketWeapon, withdrawMarketWeapon };
