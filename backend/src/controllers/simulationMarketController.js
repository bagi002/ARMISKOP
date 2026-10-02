import { previewMarketWeaponPrice } from '../services/simulationMarketService.js';

// Procena izvedene cene iz statistika (REQ-SW-092); kreiranje i povlacenje genericke stavke su uklonjeni (REQ-SW-175).
function previewMarketPrice(request, response) {
  try {
    response.json({ data: previewMarketWeaponPrice(request.body) });
  } catch (error) {
    response.status(400).json({ message: error.message });
  }
}

export { previewMarketPrice };
