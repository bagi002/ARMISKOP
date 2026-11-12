// Fiksna povrsina jedne heksagonalne celije mape.
const MAP_CELL_KM2 = 100;
const MAP_GENERATOR_VERSION = 'hex-v1';
const SEA_KEY = -1;
const DEFAULT_FRONT_WIDTH = 1.4;
const MIN_FRONT_WIDTH = 0.5;
const MAX_FRONT_WIDTH = 3;
// Heksagon poluprecnika 1 ima povrsinu 3*sqrt(3)/2, pa je jedinica mape ~6,2 km.
const MAP_KM_PER_UNIT = Math.sqrt(MAP_CELL_KM2 / (1.5 * Math.sqrt(3)));

export { DEFAULT_FRONT_WIDTH, MAP_CELL_KM2, MAP_KM_PER_UNIT, MAP_GENERATOR_VERSION, MAX_FRONT_WIDTH, MIN_FRONT_WIDTH, SEA_KEY };
