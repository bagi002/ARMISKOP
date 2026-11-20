import { createFoundedCity } from '../repositories/simulationCityFoundRepository.js';
import { findSimulationById } from '../repositories/simulationRepository.js';
import { WarError } from '../services/warErrors.js';

async function postFoundCity(request, response) {
  try {
    const founded = await createFoundedCity(
      request.params.simulationId,
      request.params.stateId,
      request.body ?? {}
    );
    const simulation = await findSimulationById(request.params.simulationId);
    response.status(201).json({ data: { ...founded, simulation } });
  } catch (error) {
    if (error instanceof WarError) {
      response.status(error.statusCode).json({ message: error.message, code: error.code });
      return;
    }
    response.status(400).json({ message: error.message });
  }
}

export { postFoundCity };
