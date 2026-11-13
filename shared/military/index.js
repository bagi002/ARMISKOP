// General, AI upravljanje vojskom (REQ-SW-389..399).
export {
  GENERAL_OPTION_SPECS, GENERAL_PARAM_LABELS, GENERAL_RUN_ORDER, defaultGeneralParams, findGeneralOptionSpec, normalizeGeneralParams
} from './generalOptions.js';
export { DEFAULT_GOAL, GOAL_KINDS, isAttackGoal, normalizeGoalParams, resolveEffectiveGoals, resolveGoalLabel } from './generalGoals.js';
export { isGeneralFree, isOrderFree, isSameGeneralOrder, resolveFreeBlocks } from './generalBlocks.js';
export { hasSectorDeficit, planMoveFight } from './generalMoveFightPlanner.js';
export { planRecruit, planRefill } from './generalLogisticsPlanner.js';
export { planRetire } from './generalRetirePlanner.js';
export { planReorganize, planReserveMoves } from './generalOrganizationPlanner.js';
export { planBranches } from './generalBranchPlanner.js';
export { planBuy, planModernize, resolveFormationGaps, resolveFormationNeeds } from './generalProcurementPlanner.js';
export { buildBudgetRequest } from './generalBudgetRequest.js';
export { CELLS_PER_BASE_UNIT, resolveForceRifles, resolveForceTarget } from './generalForceTarget.js';
export { FORCE_MIX, REQUIRED_TYPES, applyForcePlan, planForceUnits, resolveForceWeapons, unitWeapons } from './generalForceMix.js';
export { HEAVY_UNIT_TYPES, resolveReserveSoldierNeeds, sumReserveSoldierNeeds } from './generalReserveNeeds.js';
// Ministar odbrane (REQ-SW-403..408).
export { defaultSpecParams, normalizeSpecParams } from './optionParamSpecs.js';
export {
  DEFENSE_OPTION_SPECS, DEFENSE_PARAM_LABELS, DEFENSE_RUN_ORDER, defaultDefenseParams, normalizeDefenseParams
} from './defenseOptions.js';
export { armyWeight, planArmyBudgets } from './defenseBudgetPlanner.js';
export { armyCoversEnemy, planCreateArmy, planEnableGenerals, resolveFrontEnemies, resolveNewArmyName } from './defenseArmyPlanner.js';
export { isManaged, planArmyGoals, resolveForceRatio } from './defenseGoalPlanner.js';
export { planAirBases } from './defenseAirBasePlanner.js';
export { planArmyBalance } from './defenseArmyBalancePlanner.js';
