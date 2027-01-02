import { resolveProfessionFactor } from '../../../../shared/education/engineerTraits.js';
import { SCIENCE_TYPE } from '../../../../shared/education/workplace/scienceWorkplace.js';
import { listCenterEngineers } from '../../repositories/science/researcherRepository.js';

// Ko radi u kom centru (REQ-SW-1616). centers: Map(id -> centar); van struke grane inženjer radi 60 %.
async function listCenterResearchers(simulationId, centers, engineers = null) {
  if (centers.size === 0) return [];
  return (engineers ?? await listCenterEngineers(simulationId))
    .filter((engineer) => engineer.workplaceType === SCIENCE_TYPE && centers.has(Number(engineer.workplaceId)))
    .map((engineer) => {
      const centerId = Number(engineer.workplaceId);
      return {
        centerId, id: engineer.id, name: `${engineer.firstName} ${engineer.lastName}`, profession: engineer.profession ?? null,
        level: engineer.level, workPerks: engineer.workPerks ?? [], fit: resolveProfessionFactor(centers.get(centerId).branch, engineer.profession)
      };
    });
}

export { listCenterResearchers };
