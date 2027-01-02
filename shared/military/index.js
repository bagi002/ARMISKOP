// General, AI upravljanje vojskom (REQ-SW-389..399).
export {
  GENERAL_OPTION_SPECS, GENERAL_PARAM_LABELS, GENERAL_RUN_ORDER, defaultGeneralParams, findGeneralOptionSpec, normalizeGeneralParams
} from './generalOptions.js';
export {
  GENERAL_STYLES, buildStylePayload, describeStyleChange, findGeneralStyle, resolveGeneralStyle, resolveStyleOptions
} from './generalStyles.js';
export { DEFAULT_GOAL, GOAL_KINDS, isAttackGoal, normalizeGoalParams, resolveEffectiveGoals, resolveGoalLabel } from './generalGoals.js';
export {
  isGeneralFree, isOrderFree, isPeaceFormationFree, isSameGeneralOrder, resolveFreeBlocks
} from './generalBlocks.js';
export { hasSectorDeficit, planMoveFight } from './generalMoveFightPlanner.js';
export { buildAirPosts, planPeaceAirDeployment, planWarAirRebase } from './generalAirPlanner.js';
export { activeUnits, planRecruit, planRefill } from './generalLogisticsPlanner.js';
export {
  AIR_CATEGORIES, AIR_UNIT_TYPES, LAND_PER_AIR_POINT, MIN_LAND_POINTS, canFormAirBranch, describeBranchBalance, resolveAirPointRoom
} from './branchBalancePolicy.js';
export { assignMobilizationCities } from './generalMobilizationCity.js';
export { planObsolete, planRetire } from './generalRetirePlanner.js';
export { TURNS_PER_YEAR, planArmyReform, planObsoleteSales, resolvePeriodActivePercent, resolvePeriodOrganization, resolveSaleFactor } from './reform/index.js';
export { explainHierarchy, explainRefill } from './generalPlanNotes.js';
export { planReorganize } from './generalOrganizationPlanner.js';
export { planReserveMoves } from './generalReservePlanner.js';
export { resolveActiveTarget } from './generalNeighborThreat.js';
export { planBranches } from './generalBranchPlanner.js';
export { fitsBrigade, planHierarchy } from './generalHierarchyPlanner.js';
export { planBuy, resolveFormationGaps, resolveFormationNeeds } from './generalProcurementPlanner.js';
export { planModernize } from './generalModernizePlanner.js';
export { buildBudgetRequest } from './generalBudgetRequest.js';
export { CELLS_PER_BASE_UNIT, resolveForceRifles, resolveForceTarget } from './generalForceTarget.js';
export { RACE_DIMENSIONS, describeRaceLag, resolveArmsRace } from './armsRacePolicy.js';
export {
  FORCE_MIX, REQUIRED_TYPES, applyForcePlan, planForceUnits, resolveForceTenders, resolveForceWeapons, unitWeapons
} from './generalForceMix.js';
export { HEAVY_UNIT_TYPES, resolveReserveSoldierNeeds, sumReserveSoldierNeeds } from './generalReserveNeeds.js';
// Ministar odbrane (REQ-SW-403..408).
export { defaultSpecParams, normalizeSpecParams } from './optionParamSpecs.js';
export {
  DEFENSE_OPTION_SPECS, DEFENSE_PARAM_LABELS, DEFENSE_RUN_ORDER, defaultDefenseParams, normalizeDefenseParams
} from './defenseOptions.js';
export { armyWeight, planArmyBudgets } from './defenseBudgetPlanner.js';
export { armyCoversEnemy, planCreateArmy, planEnableGenerals, resolveFrontEnemies, resolveNewArmyName } from './defenseArmyPlanner.js';
export {
  assignEnemiesToArmies, forceRatioVersus, isManaged, planArmyGoals, resolveForceRatio, resolveForceRatios
} from './defenseGoalPlanner.js';
export { planUnMandateGoals } from './unMandateGoalPolicy.js';
export { PEACE_HOSTILE_RELATION, planAirBases, resolveThreatIds } from './defenseAirBasePlanner.js';
export { planArmyBalance } from './defenseArmyBalancePlanner.js';
export { isAutoArmyName, resolveArmyRoster, resolveSurplusArmies } from './surplusArmyPlanner.js';
export {
  MERGE_UNITS_PER_TURN, planFormationConsolidation, planMemberFormations, unlockedMemberFormations
} from './memberFormationPlanner.js';
export { isMilitaryAiOrphan } from './defenseAiOrphanPolicy.js';
