import { resolveBudgetSituation, summarizeLaborMarket } from '../../../../shared/government/index.js';
import { loadStateInfrastructureLevels, loadStateLaborMarket } from '../government/ministryPlannerInput.js';

// Situacija drzave za odluku premijera o budzetu (REQ-SW-715): trziste rada, univerziteti i nivo infrastrukture
// (gradovi koje pokrivaju ministri drzave, ukljucujuci clanice KF). ministryInputs: ulazi planera iz predloga.
function countUniversities(input) {
  if (!input?.cities) return null;
  return input.cities.filter((city) => !city.isOccupied).reduce((sum, city) => sum + (city.universities?.length ?? 0), 0);
}

async function loadBudgetSituation(world, ministryInputs = {}) {
  const labor = ministryInputs.industry?.cities
    ? summarizeLaborMarket(ministryInputs.industry.cities)
    : await loadStateLaborMarket(world.simulationId, world.stateId);
  const infrastructure = await loadStateInfrastructureLevels(world.simulationId, world.stateId);
  return resolveBudgetSituation({
    labor,
    universities: countUniversities(ministryInputs.education),
    infrastructureAvg: infrastructure.count ? infrastructure.avg : null
  });
}

export { countUniversities, loadBudgetSituation };
