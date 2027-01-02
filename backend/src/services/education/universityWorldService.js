import {
  resolveExpectedGraduates,
  resolveProfessionShares,
  resolveSkillShares,
  resolveUniversityProgress,
  resolveUniversityUpkeep
} from '../../../../shared/education/index.js';
import { all } from '../../config/database.js';
import { isCityOccupied } from '../../models/simulationCityOccupationModel.js';
import { listSimulationCities, findSimulationTurnNumber } from '../../repositories/simulationCityRepository.js';
import { withConfederationFilterStates } from '../../repositories/simulationConfederationFilterRepository.js';
import { listStateLabels } from '../../repositories/simulationEducationStatsRepository.js';
import { findSimulationMap } from '../../repositories/simulationMapRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { loadEconomySimulation } from '../simulationEconomyService.js';
import { loadScienceContext } from '../science/scienceContext.js';
import { findTechnologyBranch } from '../../../../shared/science/index.js';

async function countActiveGraduates(simulationId) {
  const rows = await all(
    'SELECT university_id, COUNT(*) AS total FROM simulation_engineers WHERE simulation_id = ? AND university_id IS NOT NULL GROUP BY university_id;',
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.university_id), Number(row.total)]));
}

// Centar uz univerzitet: grana, nivo i popunjena mjesta (REQ-SW-1749).
async function loadCentersByUniversity(simulationId) {
  const { centers } = await loadScienceContext(simulationId);
  return new Map(centers.map((center) => [center.universityId, {
    id: center.id, level: center.level, branch: center.branch, branchLabel: findTechnologyBranch(center.branch)?.label ?? center.branch,
    researchers: center.researchers.length, places: center.places
  }]));
}

function summarize(universities) {
  const open = universities.filter((university) => !university.isClosed);
  return {
    count: universities.length,
    closedCount: universities.length - open.length,
    upkeepPerTurn: open.reduce((sum, university) => sum + university.upkeep, 0),
    expectedGraduates: open.reduce((sum, university) => sum + university.expectedGraduates, 0),
    activeGraduates: universities.reduce((sum, university) => sum + university.activeGraduates, 0),
    topLevel: universities.reduce((max, university) => Math.max(max, university.level), 0)
  };
}

// Svi univerziteti sveta za stranicu "Univerziteti": grad, drzava, nivo, profil, diplomci i odrzavanje.
async function getSimulationUniversitiesRecord(simulationIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const map = await findSimulationMap(simulation.id);
  const cityById = new Map((await listSimulationCities(simulation.id)).map((city) => [city.id, city]));
  const stateById = new Map((await listStateLabels(simulation.id)).map((state) => [state.id, state]));
  const graduates = await countActiveGraduates(simulation.id);
  const centers = await loadCentersByUniversity(simulation.id);
  const universities = (await listSimulationUniversities(simulation.id)).map((university) => {
    const city = cityById.get(university.cityId);
    const progress = resolveUniversityProgress(university.xp);
    const state = stateById.get(university.stateId);
    const isClosed = Boolean(city && isCityOccupied(map, city));
    return {
      id: university.id,
      name: university.name,
      profile: university.profile,
      skillShares: resolveSkillShares(university.skillWeights),
      professionShares: resolveProfessionShares(university.professionWeights),
      center: centers.get(university.id) ?? null,
      builtTurn: university.builtTurn,
      cityId: university.cityId,
      cityName: university.cityName,
      stateId: university.stateId,
      stateName: state?.name ?? '',
      stateColor: state?.color ?? null,
      level: progress.level,
      progressPercent: progress.progressPercent,
      dropsNextTurn: progress.dropsNextTurn,
      isClosed,
      upkeep: isClosed ? 0 : resolveUniversityUpkeep(progress.level),
      expectedGraduates: isClosed ? 0 : resolveExpectedGraduates(progress.level),
      activeGraduates: graduates.get(university.id) ?? 0
    };
  });
  const stateIds = new Set(universities.map((university) => university.stateId));
  return {
    simulation,
    turnNumber: await findSimulationTurnNumber(simulation.id),
    summary: summarize(universities),
    states: await withConfederationFilterStates(simulation.id, [...stateById.values()].filter((state) => stateIds.has(state.id))),
    universities
  };
}

export { getSimulationUniversitiesRecord };
