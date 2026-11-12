import { aircraftFamilies } from './aircraftFamilies.js';
import { airDefenseFamilies } from './airDefenseFamilies.js';
import { armoredVehicleFamilies } from './armoredVehicleFamilies.js';
import { artilleryFamilies } from './artilleryFamilies.js';
import { helicopterFamilies } from './helicopterFamilies.js';
import { smallArmsFamilies } from './smallArmsFamilies.js';
import { tankFamilies } from './tankFamilies.js';

const marketBotFamiliesByCategory = {
  small_arms: smallArmsFamilies,
  armored_vehicles: armoredVehicleFamilies,
  artillery: artilleryFamilies,
  tanks: tankFamilies,
  pvo: airDefenseFamilies,
  helicopters: helicopterFamilies,
  aircraft: aircraftFamilies
};

export { marketBotFamiliesByCategory };
