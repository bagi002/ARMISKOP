import {
  MAX_UNIVERSITY_XP_PER_ACTION,
  UNIVERSITY_XP_POINT_COST,
  pickDefaultUniversityName,
  resolveEngineerStartLevelRange,
  resolveExpectedGraduates,
  resolveSkillShares,
  resolveUniversityBuildCost,
  resolveUniversityInvestmentCost,
  resolveUniversityProgress,
  resolveUniversityUpkeep
} from '../../../../shared/education/index.js';
import { countUniversityGraduates, listUniversityGraduates } from '../../repositories/simulationEngineerRepository.js';
import { listCityUniversities } from '../../repositories/simulationUniversityRepository.js';
import { bonusFactor } from '../../../../shared/government/index.js';
import { loadStateGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';

const TURNS_PER_YEAR = 4;

// upkeepFactor: umanjenje od Rektora u vladi drzave koja placa odrzavanje (REQ-SW-308, REQ-SW-737).
function describeOutput(level, upkeepFactor = 1) {
  const expected = resolveExpectedGraduates(level);
  return {
    level,
    upkeep: resolveUniversityUpkeep(level) * upkeepFactor,
    expectedGraduates: expected,
    expectedYearly: expected * TURNS_PER_YEAR,
    startLevelRange: resolveEngineerStartLevelRange(level)
  };
}

async function presentUniversity(university, isClosed) {
  const upkeepFactor = bonusFactor(await loadStateGovernmentBonuses(university.upkeepStateId), 'universityUpkeep');
  const progress = resolveUniversityProgress(university.xp);
  const graduates = await listUniversityGraduates(university.id);
  return {
    ...university,
    ...progress,
    ...describeOutput(progress.level, upkeepFactor),
    isClosed,
    skillShares: resolveSkillShares(university.skillWeights),
    nextLevelCost: resolveUniversityInvestmentCost(progress.xpToNextLevel),
    nextLevelPreview: describeOutput(progress.level + 1, upkeepFactor),
    activeGraduates: await countUniversityGraduates(university.id),
    recentGraduates: graduates.map((engineer) => ({
      id: engineer.id,
      fullName: `${engineer.firstName} ${engineer.lastName}`,
      level: engineer.level,
      skill: engineer.skill,
      graduatedTurn: engineer.graduatedTurn
    }))
  };
}

// Univerziteti grada za stranicu grada: napredak, sta daju, sledeci nivo i cene akcija.
async function buildCityEducation(city, isOccupied) {
  const universities = await listCityUniversities(city.id);
  return {
    universities: await Promise.all(universities.map((university) => presentUniversity(university, isOccupied))),
    universityCosts: {
      buildCost: resolveUniversityBuildCost(universities.length),
      xpPointCost: UNIVERSITY_XP_POINT_COST,
      maxXpPerAction: MAX_UNIVERSITY_XP_PER_ACTION,
      canBuild: !isOccupied
    },
    suggestedUniversityName: pickDefaultUniversityName(city.name, universities.length)
  };
}

export { buildCityEducation };
