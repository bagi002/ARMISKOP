import { requestWarApi } from './simulationWarsApiClient';

// Promjena imena vojske (REQ-SW-460); odgovor je vojska sa novim imenom.
async function renameArmy(simulationId, armyId, name) {
  return requestWarApi(`/simulations/${simulationId}/armies/${armyId}/name`, {
    method: 'PATCH',
    body: { name },
    fallbackMessage: 'Ime vojske nije promijenjeno.'
  });
}

export { renameArmy };
