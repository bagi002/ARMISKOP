import { convertStateToConfederationRecord } from '../services/confederation/convertToConfederationService.js';
import { findSimulationById } from '../repositories/simulationRepository.js';

async function postConvertToConfederation(request, response) {
  try {
    await convertStateToConfederationRecord(
      request.params.simulationId,
      request.params.stateId,
      request.body ?? {}
    );
    const simulation = await findSimulationById(request.params.simulationId);
    response.status(200).json({ data: simulation });
  } catch (error) {
    const status = error.message === 'Drzava nije pronadjena u ovoj simulaciji.'
      || error.message === 'Simulacija nije pronadjena.'
      ? 404
      : 400;
    response.status(status).json({ message: error.message });
  }
}

export { postConvertToConfederation };
