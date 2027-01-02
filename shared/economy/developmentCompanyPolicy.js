import { resolveCompanyRevenue } from '../education/engineerPerkEffects.js';
import { findDevelopmentCompanyType } from './developmentCompanyCatalog.js';
import { OFF_PROFESSION_FACTOR, resolveProfessionFactor } from '../education/engineerTraits.js';
import { resolveFactoryLevel, resolveFactoryProgress } from './factoryPolicy.js';

// Pravila razvojne kompanije (REQ-SW-1631, REQ-SW-1632). Pragovi nivoa i pad XP-a su isti kao kod fabrike.
const DEVELOPMENT_COMPANY_BUILD_COST = 100000;
// Svaka postojeća razvojna kompanija u istom gradu poskupljuje sljedeću za ovaj udio osnovne cijene.
const DEVELOPMENT_COMPANY_BUILD_COST_STEP_RATIO = 0.5;
const DEVELOPMENT_COMPANY_XP_POINT_COST = 300;
const DEVELOPMENT_COMPANY_SEATS_PER_LEVEL = 5;
const DEVELOPMENT_COMPANY_LEVEL_POWER = 0.25;
const DEVELOPMENT_ENGINEER_LEVEL_POWER = 0.75;
const MAX_DEVELOPMENT_COMPANY_XP_PER_ACTION = 100000;

const atLeastOne = (value) => Math.max(1, Math.floor(Number(value) || 1));

function resolveDevelopmentCompanySeats(level) {
  return DEVELOPMENT_COMPANY_SEATS_PER_LEVEL * atLeastOne(level);
}

function resolveDevelopmentCompanyBuildCost(typeKey, existingInCity = 0) {
  const factor = findDevelopmentCompanyType(typeKey)?.buildCostFactor ?? 1;
  const count = Math.max(0, Math.floor(Number(existingInCity) || 0));
  return DEVELOPMENT_COMPANY_BUILD_COST * factor * (1 + DEVELOPMENT_COMPANY_BUILD_COST_STEP_RATIO * count);
}

function resolveDevelopmentCompanyInvestmentCost(points) {
  return Math.max(0, Number(points) || 0) * DEVELOPMENT_COMPANY_XP_POINT_COST;
}

// Prihod jednog inženjera po potezu: osnova vrste x nivo kompanije^0,25 x nivo inženjera^0,75 x struka x računarstvo,
// uvećano za mrežu telekomunikacija u gradu (REQ-SW-1721).
function resolveDevelopmentEngineerIncome({ typeKey, companyLevel, engineerLevel, profession, computing = 1, networkShare = 0 }) {
  const type = findDevelopmentCompanyType(typeKey);
  if (!type) return 0;
  const match = resolveProfessionFactor(type.profession, profession);
  return type.baseIncome * atLeastOne(companyLevel) ** DEVELOPMENT_COMPANY_LEVEL_POWER
    * atLeastOne(engineerLevel) ** DEVELOPMENT_ENGINEER_LEVEL_POWER * match * computing * (1 + networkShare);
}

// company: { typeKey, level, engineers: [{ level, profession, workPerks? }] }. Prazna kompanija ne donosi ništa.
// Perkovi Konstruktor i Vođa tima (REQ-SW-1660) djeluju među inženjerima iste kompanije.
function resolveDevelopmentCompanyIncome(company, computing = 1) {
  const members = (company.engineers ?? []).map((engineer, index) => ({
    id: index,
    workPerks: engineer.workPerks,
    revenue: resolveDevelopmentEngineerIncome({
      typeKey: company.typeKey, companyLevel: company.level, engineerLevel: engineer.level,
      profession: engineer.profession, computing, networkShare: company.networkShare
    })
  }));
  return [...resolveCompanyRevenue(members).values()].reduce((sum, value) => sum + value, 0);
}

// Nivo, napredak i pad XP-a (isti kao fabrika) i mjesta za inženjere.
function resolveDevelopmentCompanyProgress(xp, decayFactor = 1) {
  const progress = resolveFactoryProgress(xp, 1 - decayFactor);
  return { ...progress, seats: resolveDevelopmentCompanySeats(progress.level) };
}

export {
  DEVELOPMENT_COMPANY_BUILD_COST,
  DEVELOPMENT_COMPANY_BUILD_COST_STEP_RATIO,
  DEVELOPMENT_COMPANY_SEATS_PER_LEVEL,
  DEVELOPMENT_COMPANY_XP_POINT_COST,
  MAX_DEVELOPMENT_COMPANY_XP_PER_ACTION,
  OFF_PROFESSION_FACTOR,
  resolveDevelopmentCompanyBuildCost,
  resolveDevelopmentCompanyIncome,
  resolveDevelopmentCompanyInvestmentCost,
  resolveDevelopmentCompanyProgress,
  resolveDevelopmentCompanySeats,
  resolveDevelopmentEngineerIncome,
  resolveFactoryLevel as resolveDevelopmentCompanyLevel
};
