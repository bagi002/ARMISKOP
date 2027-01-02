import { DEVELOPMENT_COMPANY_TYPES, resolveDevelopmentCompanySeats } from '../../../shared/economy/index.js';
import { ENGINEER_PROFESSIONS } from '../../../shared/education/index.js';
import { OPEN_TECHNOLOGY_BRANCHES, resolveScienceCenterPlaces } from '../../../shared/science/index.js';

// Šta otvara radna mjesta inženjerima (REQ-SW-1742). Samo uslovi koje igrač mijenja; posao inženjer bira sam.
const OPENING_RULES = Object.freeze([
  { key: 'factory', label: 'Fabrika', text: '+1 mjesto po novoj fabrici ili nivou; struka nije važna' },
  { key: 'science', label: 'Naučni centar', text: `${resolveScienceCenterPlaces(1)} mjesta po nivou; puna snaga u struci grane` },
  { key: 'development', label: 'Razvojna kompanija', text: `${resolveDevelopmentCompanySeats(1)} mjesta po nivou; puna snaga u struci biroa` }
]);

// Gdje struka radi punom snagom osim u fabrici.
function describeProfessionPlaces(professionKey) {
  const places = [
    ...OPEN_TECHNOLOGY_BRANCHES.filter((branch) => branch.key === professionKey).map((branch) => `centar (${branch.label})`),
    ...DEVELOPMENT_COMPANY_TYPES.filter((type) => type.profession === professionKey).map((type) => type.label.toLowerCase())
  ];
  return places.length ? places.join(', ') : 'samo fabrika punom snagom';
}

const professionLabelOf = (key) => ENGINEER_PROFESSIONS.find((entry) => entry.key === key)?.label ?? key;

export { OPENING_RULES, describeProfessionPlaces, professionLabelOf };
