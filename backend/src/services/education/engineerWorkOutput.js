import { resolveDevelopmentEngineerIncome } from '../../../../shared/economy/index.js';
import { resolveCompanyRevenue, resolveResearcherPoints } from '../../../../shared/education/engineerPerkEffects.js';
import { resolveProfessionFactor } from '../../../../shared/education/engineerTraits.js';
import { resolveResearchPoints } from '../../../../shared/science/index.js';
import { placeKeyOf } from '../../../../shared/education/workplace/workplaceModel.js';
import { resolveComputingIncomeMultiplier } from '../../models/developmentComputingModel.js';

// Prihod ovog inženjera uz perkove cijele kompanije (Konstruktor, Vođa tima), isti račun kao u obračunu.
function resolveMemberIncome(company, engineerId, computing) {
  const members = company.engineers.map((member) => ({
    id: member.id,
    workPerks: member.workPerks,
    revenue: resolveDevelopmentEngineerIncome({
      typeKey: company.typeKey, companyLevel: company.level, engineerLevel: member.level, profession: member.profession, computing
    })
  }));
  return resolveCompanyRevenue(members).get(engineerId) ?? 0;
}

// Šta inženjer donosi u naučnom centru ili razvojnoj kompaniji (REQ-SW-1748); fabrika ima svoj doprinos vještine.
function resolveWorkOutput(presented, context) {
  if (presented.workplaceKind === 'science') {
    const center = context.centerById.get(Number(presented.centerId));
    const fit = resolveProfessionFactor(center.branch, presented.profession);
    const points = resolveResearcherPoints(presented, resolveResearchPoints(presented.level, fit));
    return { kind: 'science', points, isOffProfession: fit < 1 };
  }
  if (presented.workplaceKind === 'development') {
    const company = context.workplaceByKey.get(placeKeyOf(presented));
    return {
      kind: 'development',
      income: resolveMemberIncome(company, presented.id, resolveComputingIncomeMultiplier(presented.workStateId, context)),
      isOffProfession: resolveProfessionFactor(company.profession, presented.profession) < 1
    };
  }
  return null;
}

export { resolveWorkOutput };
