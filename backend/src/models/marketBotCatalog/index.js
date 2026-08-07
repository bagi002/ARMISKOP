import { aircraftFamilies } from './aircraftFamilies.js';
import { airDefenseFamilies } from './airDefenseFamilies.js';
import { armoredVehicleFamilies } from './armoredVehicleFamilies.js';
import { artilleryFamilies } from './artilleryFamilies.js';
import { helicopterFamilies } from './helicopterFamilies.js';
import { tankFamilies } from './tankFamilies.js';

const marketBotFamiliesByCategory = {
  armored_vehicles: armoredVehicleFamilies,
  artillery: artilleryFamilies,
  tanks: tankFamilies,
  pvo: airDefenseFamilies,
  helicopters: helicopterFamilies,
  aircraft: aircraftFamilies
};

export { marketBotFamiliesByCategory };
