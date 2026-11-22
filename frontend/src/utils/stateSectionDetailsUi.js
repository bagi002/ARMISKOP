import { resolveFactoryInvestmentCost } from './economyEngine.js';

// Zajednicka pravila sekcija drzave (REQ-SW-625); autorizacija ostaje i na serveru.
function canChangeCityCapital(state, city, ownsState) {
  return Boolean(state?.canChangeCapital && ownsState(state.id) && !city.isCapital && !city.isOccupied);
}

function factoryInvestmentCost(state, factories, points) {
  return (state.governmentCostFactors?.factoryXp ?? 1) * factories.reduce(
    (sum, factory) => sum + resolveFactoryInvestmentCost(points, factory.engineerEffects?.development ?? 0), 0
  );
}

function resolveArmyReadiness(army) {
  const personnel = Math.max(0, Number(army.personnel) || 0);
  const soldiers = Math.max(0, Number(army.soldiers) || 0);
  return personnel > 0 ? Math.min(100, soldiers / personnel * 100) : null;
}

function summarizeArmyCardDetail(detail) {
  return {
    readiness: resolveArmyReadiness(detail),
    activeBattleCount: new Set((detail.groups ?? []).map((group) => group.engagedBattleId).filter((id) => id != null)).size
  };
}

export { canChangeCityCapital, factoryInvestmentCost, resolveArmyReadiness, summarizeArmyCardDetail };
