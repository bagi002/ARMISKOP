import { normalizeProfessionWeights } from '../../../../shared/education/universityProfessionWeights.js';
import { resolveNeededProfessionWeights } from '../../../../shared/science/index.js';
import { countEngineersByState } from '../../repositories/science/researcherRepository.js';
import { listSimulationUniversities } from '../../repositories/simulationUniversityRepository.js';
import { loadScienceContext } from './scienceContext.js';

// Radnje usmjerenja na struke za univerzitete koje ministar smije mijenjati (REQ-SW-1627).
async function planProfessionFocus(simulationId, coveredStateIds, universities) {
  const covered = new Set(coveredStateIds.map(Number));
  const { centers } = await loadScienceContext(simulationId);
  const free = {};
  centers.filter((center) => covered.has(center.stateId) && !center.isOccupied).forEach((center) => {
    free[center.branch] = (free[center.branch] ?? 0) + Math.max(0, center.places - center.researchers.length);
  });
  const waiting = {};
  (await countEngineersByState(simulationId)).filter((entry) => covered.has(entry.stateId))
    .forEach((entry) => { waiting[entry.profession] = (waiting[entry.profession] ?? 0) + entry.waiting; });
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
