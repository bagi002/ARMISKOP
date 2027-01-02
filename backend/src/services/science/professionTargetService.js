import { normalizeProfessionWeights } from '../../../../shared/education/universityProfessionWeights.js';
import { resolveNeededProfessionWeights } from '../../../../shared/science/index.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { loadScienceContext } from './scienceContext.js';

// Radnje usmjerenja na struke za univerzitete koje ministar smije mijenjati (REQ-SW-1627).
async function planProfessionFocus(simulationId, coveredStateIds, universities) {
  const covered = new Set(coveredStateIds.map(Number));
  const engineers = await listSimulationEngineers(simulationId);
  const { centers } = await loadScienceContext(simulationId, { engineers });
  const free = {};
  centers.filter((center) => covered.has(center.stateId) && !center.isOccupied).forEach((center) => {
    free[center.branch] = (free[center.branch] ?? 0) + Math.max(0, center.places - center.researchers.length);
  });
  const waiting = {};
  engineers.filter((engineer) => covered.has(Number(engineer.workStateId)) && engineer.factoryId === null && !engineer.workplaceType)
    .forEach((engineer) => { waiting[engineer.profession] = (waiting[engineer.profession] ?? 0) + 1; });
  const weights = resolveNeededProfessionWeights({ free, waiting });
  if (!weights) return [];
  const current = new Map((await listSimulationUniversities(simulationId))
    .map((university) => [university.id, normalizeProfessionWeights(university.professionWeights)]));
  return universities.filter(({ id }) => JSON.stringify(current.get(id)) !== JSON.stringify(weights))
    .map((university) => ({
      universityId: university.id, cityId: university.cityId, professionWeights: weights,
      reason: `${university.name}: struke prema praznim mjestima u naučnim centrima`
    }));
}

export { planProfessionFocus };
