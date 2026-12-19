import { requestWarApi } from './simulationWarsApiClient';

function previewWeaponPrice(simulationId, stats) {
  return requestWarApi(`/simulations/${simulationId}/market-weapons/price-preview`, {
    method: 'POST', body: stats, fallbackMessage: 'Cijena trenutno nije dostupna.'
  });
}

export { previewWeaponPrice };
