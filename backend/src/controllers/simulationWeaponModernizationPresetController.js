import { listWeaponModernizationPresetRecords } from '../services/simulationWeaponModernizationPresetService.js';

function resolveStatusCode(message) {
  return message === 'Simulacija nije pronadjena.' ? 404 : 400;
}

async function listWeaponModernizationPresets(request, response) {
  try {
    const presets = await listWeaponModernizationPresetRecords(request.params.simulationId, {
      sourceName: request.query.sourceName,
      modernizationLevel: request.query.modernizationLevel
    });

    response.status(200).json({
      data: presets
    });
  } catch (error) {
    response.status(resolveStatusCode(error.message)).json({
      message: error.message
    });
  }
}

export { listWeaponModernizationPresets };
