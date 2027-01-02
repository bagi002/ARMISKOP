import { developmentWorkplaceType } from './developmentWorkplace.js';
import { factoryWorkplaceType } from './factoryWorkplace.js';
import { scienceWorkplaceType } from './scienceWorkplace.js';

// Vrste radnih mjesta na tržištu (REQ-SW-1592). Nova vrsta dodaje samo svoj zapis:
// { type, preference, estimateEarnings({ place, engineer, others, levelSumsOf }) => EUR po potezu }.
// Struku mjesta procjena vrste uračunava sama (resolveProfessionFactor iz engineerTraits.js).
const WORKPLACE_TYPES = new Map([factoryWorkplaceType, scienceWorkplaceType, developmentWorkplaceType].map((entry) => [entry.type, entry]));

const resolveWorkplaceType = (type) => WORKPLACE_TYPES.get(type);

export { WORKPLACE_TYPES, resolveWorkplaceType };
