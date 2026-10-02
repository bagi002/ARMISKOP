// Sedam stalnih kompanija: identitet, stil oznaka, misija i pocetni nagib parametara (plan 5.1, 9.3, Dodatak C).
const NAMING_STYLES = Object.freeze({ eastern: 'Istocni', western: 'Zapadni', european: 'Evropski' });

const COMPANY_PROFILES = Object.freeze([
  {
    code: 'C01', name: 'Atlas', style: 'eastern', primary: 'tanks', secondary: 'armored_vehicles',
    missionCode: 'tank_leader',
    missionTitle: 'Vodeci proizvodjac tenkova',
    goals: { profit: 0.3, growth: 0.35, safety: 0.15, reliability: 0.15, innovation: 0.05 },
    tilt: { targetUtilization: 0.8 },
    positions: { primary: ['standard', 'economy'], secondary: ['standard'] }
  },
  {
    code: 'C02', name: 'Vektor', style: 'european', primary: 'armored_vehicles', secondary: 'tanks',
    missionCode: 'value_leader',
    missionTitle: 'Najpovoljnije naoruzanje',
    goals: { profit: 0.35, growth: 0.3, safety: 0.2, reliability: 0.1, innovation: 0.05 },
    tilt: { priceAggressiveness: -0.5, minNewProductionMargin: 0.07 },
    positions: { primary: ['economy', 'standard'], secondary: ['economy'] }
  },
  {
    code: 'C03', name: 'Meridian', style: 'western', primary: 'artillery', secondary: 'pvo',
    missionCode: 'reliable_partner',
    missionTitle: 'Najpouzdaniji partner',
    goals: { profit: 0.3, growth: 0.1, safety: 0.2, reliability: 0.4, innovation: 0 },
    tilt: { stockTargetTurns: 2, concessionRate: 0.4, buyerStrictness: -0.25 },
    positions: { primary: ['standard', 'premium'], secondary: ['standard'] }
  },
  {
    code: 'C04', name: 'Orion', style: 'eastern', primary: 'artillery', secondary: 'armored_vehicles',
    missionCode: 'fast_growth',
    missionTitle: 'Najbrzi rast kroz nove kategorije',
    goals: { profit: 0.25, growth: 0.4, safety: 0.15, reliability: 0.1, innovation: 0.1 },
    tilt: { categoryEntryThreshold: 0.25, maxCategories: 4, riskAversion: 0.7 },
    positions: { primary: ['standard', 'economy'], secondary: ['standard'] }
  },
  {
    code: 'C05', name: 'Polaris', style: 'western', primary: 'aircraft', secondary: 'helicopters',
    missionCode: 'aircraft_leader',
    missionTitle: 'Najbolji avioni na trzistu',
    goals: { profit: 0.25, growth: 0.15, safety: 0.15, reliability: 0.1, innovation: 0.35 },
    tilt: { successorThreshold: 0.45, paybackTarget: 12 },
    positions: { primary: ['premium', 'standard'], secondary: ['standard'] }
  },
  {
    code: 'C06', name: 'Titan', style: 'european', primary: 'helicopters', secondary: 'aircraft',
    missionCode: 'air_value',
    missionTitle: 'Najvise borbene moci za novac u vazduhoplovstvu',
    goals: { profit: 0.35, growth: 0.25, safety: 0.2, reliability: 0.15, innovation: 0.05 },
    tilt: {},
    mix: 'defense',
    positions: { primary: ['standard', 'standard'], secondary: ['standard'] }
  },
  {
    code: 'C07', name: 'Zenith', style: 'eastern', primary: 'pvo', secondary: 'artillery',
    missionCode: 'air_defense_leader',
    missionTitle: 'Najjaca protivvazdusna odbrana',
    goals: { profit: 0.3, growth: 0.15, safety: 0.2, reliability: 0.1, innovation: 0.25 },
    tilt: { successorThreshold: 0.5 },
    positions: { primary: ['premium', 'standard'], secondary: ['standard'] }
  }
]);

const GOAL_KEYS = Object.freeze(['profit', 'growth', 'safety', 'reliability', 'innovation']);
const GOAL_LABELS = Object.freeze({
  profit: 'Profitabilnost', growth: 'Rast', safety: 'Sigurnost', reliability: 'Pouzdanost', innovation: 'Inovacija'
});

function findCompanyProfile(code) {
  return COMPANY_PROFILES.find((profile) => profile.code === code) ?? null;
}

// Tezine ciljeva: svaka 0..0,6 i zbir 1 (normalizacija nakon ogranicenja).
function normalizeGoalWeights(weights) {
  const clamped = GOAL_KEYS.map((key) => Math.min(0.6, Math.max(0, Number(weights?.[key]) || 0)));
  const total = clamped.reduce((sum, value) => sum + value, 0);

  if (total <= 0) {
    return Object.fromEntries(GOAL_KEYS.map((key) => [key, 0.2]));
  }

  return Object.fromEntries(GOAL_KEYS.map((key, index) => [key, Number((clamped[index] / total).toFixed(4))]));
}

export { COMPANY_PROFILES, GOAL_KEYS, GOAL_LABELS, NAMING_STYLES, findCompanyProfile, normalizeGoalWeights };
