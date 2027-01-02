// Naučni centri u očima ministra prosvjete (REQ-SW-1622): šta vrijedi čuvati, dizati i graditi. Novo mjesto se
// otvara samo kad će ga neko uzeti, jer inženjeri sami biraju posao.
// cities: [{ id, name, stateId, isOccupied, universities: [{ id, name, level }], centers: [{ id, universityId, name, xp,
//   universityLevel, places, researchers }], science: { wage, factoryWage, waiting, engineers } }]
import { resolveFactoryLevel, resolveFactoryLevelThreshold } from '../economy/factoryPolicy.js';
import {
  SCIENCE_CENTER_BUILD_COST, SCIENCE_CENTER_PLACES_PER_LEVEL, SCIENCE_CENTER_XP_DECAY_RATE, SCIENCE_EQUIPMENT_PER_RESEARCHER,
  resolveScienceCenterInvestmentCost, resolveScienceCenterXpRoom
} from '../science/scienceCenterPolicy.js';

// Iste mjere po kojima inženjer mijenja posao: drugo mjesto mora vrijediti 30 % više, a sklonost ka nauci daje 20 %.
const SWITCH_RATIO = 1.3;
const PREFERENCE_BONUS = 1.2;
const SCIENCE_PREFERENCE_SHARE = 1 / 3;

const open = (cities) => cities.filter((city) => !city.isOccupied);

// Udio zaposlenih koji bi iz fabrike prešli u centar.
function resolveScienceAttraction({ wage = 0, factoryWage = 0 } = {}) {
  if (!(wage > 0)) return 0;
  if (wage >= factoryWage * SWITCH_RATIO) return 1;
  return wage * PREFERENCE_BONUS >= factoryWage * SWITCH_RATIO ? SCIENCE_PREFERENCE_SHARE : 0;
}

// Gradovi istog ministra dijele jedan zbir inženjera (kod konfederacije i preko više država), pa se broji jednom.
const sharedScience = (cities) => [...new Set(cities.map((city) => city.science).filter(Boolean))];

// Koliko bi novih istraživača došlo preko mjesta koja već postoje.
function resolveIncomingResearchers(cities) {
  const supply = sharedScience(open(cities)).reduce((sum, science) => sum + (science.wage > 0 ? science.waiting : 0)
    + Math.floor(resolveScienceAttraction(science) * science.engineers), 0);
  const free = open(cities).flatMap((city) => city.centers ?? [])
    .reduce((sum, center) => sum + Math.max(0, center.places - center.researchers), 0);
  return Math.max(0, supply - free);
}

// EUR po potezu od jednog istraživača: poeni minus oprema i, ako dolazi iz fabrike, ono što je tamo donosio.
function netResearcherValue(science) {
  return (science?.wage ?? 0) - SCIENCE_EQUIPMENT_PER_RESEARCHER - (science?.waiting > 0 ? 0 : science?.factoryWage ?? 0);
}

const xpToReach = (level, xp, decayFactor = 1) =>
  Math.max(0, Math.ceil(resolveFactoryLevelThreshold(level) / (1 - SCIENCE_CENTER_XP_DECAY_RATE * decayFactor) - xp));

function project(type, city, xp, cost, places, extra) {
  return { type, cityId: city.id, cityName: city.name, xp, cost, places, value: places * netResearcherValue(city.science), ...extra };
}

function cityProjects(city, incoming) {
  const science = city.science;
  const net = netResearcherValue(science);
  if (!science || !(net > 0)) return [];
  const centers = city.centers ?? [];
  const added = Math.min(SCIENCE_CENTER_PLACES_PER_LEVEL, incoming);
  const list = [];
  centers.forEach((center) => {
    const level = resolveFactoryLevel(center.xp);
    const ref = { centerId: center.id, centerName: center.name };
    const held = center.researchers - SCIENCE_CENTER_PLACES_PER_LEVEL * (level - 1);
    const keepXp = level > 1 ? xpToReach(level, center.xp, center.decayFactor) : 0;
    if (held > 0 && keepXp > 0) list.push(project('keep', city, keepXp, resolveScienceCenterInvestmentCost(keepXp), held, ref));
    const raiseXp = xpToReach(level + 1, center.xp, center.decayFactor);
    const full = center.researchers >= center.places;
    if (full && added > 0 && raiseXp > 0 && raiseXp <= resolveScienceCenterXpRoom(center.xp, center.universityLevel)) {
      list.push(project('invest', city, raiseXp, resolveScienceCenterInvestmentCost(raiseXp), added, ref));
    }
  });
  const used = new Set(centers.map((center) => center.universityId));
  (city.universities ?? []).filter((university) => !used.has(university.id)).forEach((university) => {
    if (added <= 0) return;
    list.push(project('build', city, 0, SCIENCE_CENTER_BUILD_COST, added,
      { universityId: university.id, centerName: `Naučni centar – ${university.name}` }));
  });
  return list;
}

// Svi isplativi projekti, od najvrednijeg po EUR.
function listScienceProjects(cities) {
  // "Prvo ovdje" iz mandata: gradovi sa oznakom isPriority idu ispred isplativijih.
  const priority = new Set(cities.filter((city) => city.isPriority).map((city) => city.id));
  const incoming = resolveIncomingResearchers(cities);
  return open(cities).flatMap((city) => cityProjects(city, incoming))
    .filter((entry) => entry.value > 0 && entry.cost > 0)
    .sort((left, right) => Number(priority.has(right.cityId)) - Number(priority.has(left.cityId))
      || right.value / right.cost - left.value / left.cost);
}

export { listScienceProjects, netResearcherValue, resolveIncomingResearchers, resolveScienceAttraction, sharedScience };
