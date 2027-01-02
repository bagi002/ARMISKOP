import { resolveProfessionFactor } from '../../../../shared/education/engineerTraits.js';
import { SCIENCE_TYPE } from '../../../../shared/education/workplace/scienceWorkplace.js';
import { listSimulationEngineers } from '../../repositories/simulationEngineerRepository.js';

// Ko radi u kom centru (REQ-SW-1616). centers: Map(id -> centar); van struke grane inženjer radi 60 %.
async function listCenterResearchers(simulationId, centers, engineers = null) {
  return (engineers ?? await listSimulationEngineers(simulationId))
    .filter((engineer) => engineer.workplaceType === SCIENCE_TYPE && centers.has(Number(engineer.workplaceId)))
    .map((engineer) => {
      const centerId = Number(engineer.workplaceId);
      return {
        centerId, id: engineer.id, name: `${engineer.firstName} ${engineer.lastName}`, profession: engineer.profession ?? null,
        level: engineer.level, fit: resolveProfessionFactor(centers.get(centerId).branch, engineer.profession)
      };
    });
}

export { listCenterResearchers };
