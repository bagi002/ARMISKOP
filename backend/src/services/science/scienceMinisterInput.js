import { ENGINEER_SKILLS } from '../../../../shared/education/engineerSkillPolicy.js';
import { engineerSlots } from '../../../../shared/government/offers/educationOffer.js';
import { OPEN_TECHNOLOGY_BRANCHES, resolvePointValue, resolveResearchPoints } from '../../../../shared/science/index.js';
import { countEngineersByState } from '../../repositories/science/researcherRepository.js';
import { loadScienceContext } from './scienceContext.js';

// Šta ministar prosvjete zna o centrima (REQ-SW-1622): mjesta, istraživači, vrijednost istraživača i ko čeka posao.
const AVERAGE_ENGINEER_LEVEL = 6;

async function loadScienceInput(simulationId) {
  return { context: await loadScienceContext(simulationId), counts: await countEngineersByState(simulationId) };
}

function presentCenters(science, cityId) {
  return (science?.context.centers ?? []).filter((center) => center.cityId === cityId).map((center) => ({
    id: center.id, universityId: center.universityId, name: center.name, xp: center.xp, universityLevel: center.universityLevel,
    places: center.places, researchers: center.researchers.length, decayFactor: center.decayFactor
  }));
}

// EUR po potezu koje bi prosječan istraživač donio u najvrednijoj grani države.
async function researcherWage(context, ownerId) {
  const bases = await context.loadBases(ownerId);
  const values = OPEN_TECHNOLOGY_BRANCHES.map(({ key }) => resolvePointValue({
    branch: key, points: context.technology.get(ownerId)?.[key]?.points ?? 0, population: context.population.get(ownerId) ?? 0,
    bestLevel: context.bestLevels[key], bases
  }));
  return resolveResearchPoints(AVERAGE_ENGINEER_LEVEL) * Math.max(0, ...values);
}

async function summarizeScience(science, stateId, cities) {
  if (!science) return null;
  const factories = cities.map((city) => ({ ...city, factories: city.factories.map((factory) => ({ ...factory, engineerCount: 0 })) }));
  const slots = engineerSlots(factories, false);
  const covered = new Set([stateId, ...cities.map((city) => Number(city.stateId))]);
  const own = science.counts.filter((entry) => covered.has(entry.stateId));
  return {
    wage: await researcherWage(science.context, science.context.ownerOf(stateId)),
    factoryWage: slots.reduce((sum, list) => sum + (list[0] ?? 0), 0) / ENGINEER_SKILLS.length,
    waiting: own.reduce((sum, entry) => sum + entry.waiting, 0),
    engineers: own.reduce((sum, entry) => sum + entry.inFactory, 0)
  };
}

export { loadScienceInput, presentCenters, summarizeScience };
