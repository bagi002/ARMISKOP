import {
  SCIENCE_CENTER_BUILD_COST, SCIENCE_CENTER_XP_POINT_COST, SCIENCE_EQUIPMENT_PER_RESEARCHER, TECHNOLOGY_BRANCHES,
  resolveBranchLevelValue, resolveCatchUpFactor, resolveSavingFactor, resolveResearchPoints, resolveResearchersToKeep, resolveScienceCenterProgress,
  resolveScienceEquipmentCost, resolveTechnologyStep, resolveTechnologyThreshold, TECHNOLOGY_DECAY_RATE,
  TECHNOLOGY_PLATEAU_LEVEL, isNearPlateau
} from '../../../../shared/science/index.js';
import { isGovernmentLed } from './branchChoiceService.js';
import { loadScienceContext } from './scienceContext.js';

// Ministri koji prijavljuju vrijednost svoje grane (REQ-SW-1701).
const MINISTRY_PROPOSERS = Object.freeze({
  defense: 'ministar odbrane', infrastructure: 'ministar infrastrukture', interior: 'ministar unutrašnjih poslova'
});

// Podaci za stranicu grada i ekran Država → Nauka (REQ-SW-1620).
function presentBranches(context, ownerId, bases) {
  const population = context.population.get(ownerId) ?? 0;
  const own = context.technology.get(ownerId) ?? {};
  const centers = context.centers.filter((center) => center.ownerId === ownerId);
  return TECHNOLOGY_BRANCHES.filter((branch) => branch.open).map((branch) => {
    const points = own[branch.key]?.points ?? 0;
    const level = own[branch.key]?.level ?? 0;
    const inBranch = centers.filter((center) => center.branch === branch.key);
    const researchers = inBranch.flatMap((center) => center.researchers);
    const research = inBranch.reduce((sum, center) => sum + center.research, 0);
    const threshold = resolveTechnologyThreshold(level, population);
    const step = resolveTechnologyStep(level + 1, population);
    const catchUp = resolveCatchUpFactor(level, context.bestLevels[branch.key]);
    return {
      key: branch.key,
      label: branch.label,
      affects: branch.affects,
      // Grane koje štede prikazuju stvarno sniženje, i sadašnje i sljedećeg nivoa.
      saves: Boolean(branch.saves),
      percentPerLevel: branch.saves ? (1 - resolveSavingFactor(branch.key, level + 1) / resolveSavingFactor(branch.key, level)) * 100
        : branch.perLevel * 100,
      percent: branch.saves ? (1 - resolveSavingFactor(branch.key, level)) * 100 : branch.perLevel * level * 100,
      proposedBy: MINISTRY_PROPOSERS[branch.ministry] ?? null,
      level,
      points,
      progressPercent: Math.max(0, Math.min(100, ((points - threshold) / step) * 100)),
      researchers: researchers.length,
      // Koliko istraživača nivoa 6 u struci samo čuva sadašnji, odnosno sljedeći nivo.
      researchersToKeep: resolveResearchersToKeep(level, population),
      researchersToKeepNext: resolveResearchersToKeep(level + 1, population),
      researchPerTurn: research * catchUp,
      isHeld: level === 0 || research * catchUp >= threshold * TECHNOLOGY_DECAY_RATE - 1e-9,
      bestLevel: context.bestLevels[branch.key],
      catchUpPercent: Math.round((catchUp - 1) * 100),
      plateauLevel: TECHNOLOGY_PLATEAU_LEVEL,
      isNearPlateau: isNearPlateau(level),
      levelValue: resolveBranchLevelValue(branch.key, bases, level),
      // Bez prihoda na koji djeluje grana ne donosi ništa.
      isIdle: !(bases[branch.key] > 0)
    };
  });
}

async function presentCenter(center) {
  return {
    ...center,
    ...resolveScienceCenterProgress(center.xp, center.universityLevel, center.decayFactor),
    researcherCount: center.researchers.length,
    equipment: resolveScienceEquipmentCost(center.researchers.length),
    isGovernmentLed: await isGovernmentLed(center.upkeepStateId),
    averagePoints: resolveResearchPoints(6)
  };
}

const SCIENCE_COSTS = Object.freeze({
  buildCost: SCIENCE_CENTER_BUILD_COST, xpPointCost: SCIENCE_CENTER_XP_POINT_COST, equipmentPerResearcher: SCIENCE_EQUIPMENT_PER_RESEARCHER
});

async function buildOwnerScience(context, ownerId) {
  return { ownerId, population: context.population.get(ownerId) ?? 0, branches: presentBranches(context, ownerId, await context.loadBases(ownerId)) };
}

async function buildCityScience(simulationId, city) {
  const context = await loadScienceContext(simulationId);
  const centers = context.centers.filter((center) => center.cityId === city.id);
  return {
    ...(await buildOwnerScience(context, context.ownerOf(city.stateId))),
    centers: await Promise.all(centers.map(presentCenter)),
    costs: SCIENCE_COSTS
  };
}

async function buildStateScience(simulationId, stateId) {
  const context = await loadScienceContext(simulationId);
  const ownerId = context.ownerOf(stateId);
  const centers = context.centers.filter((center) => center.ownerId === ownerId);
  return {
    ...(await buildOwnerScience(context, ownerId)),
    centers: await Promise.all(centers.map(presentCenter)),
    costs: SCIENCE_COSTS
  };
}

export { buildCityScience, buildStateScience };
