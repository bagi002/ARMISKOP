import { resolveDevelopmentEngineerIncome } from '../../../../shared/economy/index.js';
import { resolveProfessionFactor } from '../../../../shared/education/engineerTraits.js';
import { resolveResearchPoints } from '../../../../shared/science/index.js';
import { placeKeyOf } from '../../../../shared/education/workplace/workplaceModel.js';
import { resolveComputingIncomeMultiplier } from '../../models/developmentComputingModel.js';

// Šta inženjer donosi u naučnom centru ili razvojnoj kompaniji (REQ-SW-1748); fabrika ima svoj doprinos vještine.
function resolveWorkOutput(presented, context) {
  if (presented.workplaceKind === 'science') {
    const center = context.centerById.get(Number(presented.centerId));
    const fit = resolveProfessionFactor(center.branch, presented.profession);
    return { kind: 'science', points: resolveResearchPoints(presented.level, fit), isOffProfession: fit < 1 };
  }
  if (presented.workplaceKind === 'development') {
    const company = context.workplaceByKey.get(placeKeyOf(presented));
    const input = { typeKey: company.typeKey, companyLevel: company.level, engineerLevel: presented.level, profession: presented.profession };
    const computing = resolveComputingIncomeMultiplier(presented.workStateId);
    return {
      kind: 'development',
      income: resolveDevelopmentEngineerIncome({ ...input, computing }),
      isOffProfession: resolveProfessionFactor(company.profession, presented.profession) < 1
    };
  }
  return null;
}

export { resolveWorkOutput };
