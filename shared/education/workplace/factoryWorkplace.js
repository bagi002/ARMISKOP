import { resolveCityIncome } from '../../economy/employmentPolicy.js';
import { resolveFactoryInvestmentCost, resolveFactoryXpDecay } from '../../economy/factoryPolicy.js';
import { combineDecayReduction } from '../../science/technologyEffects.js';
import { applyGovernmentIncome } from '../../government/index.js';
import { ENGINEER_SKILL_KEYS, resolveSkillEffect } from '../engineerSkillPolicy.js';
import { resolveFactorySkillLevel } from '../engineerPerkEffects.js';
import { FACTORY_TYPE, createPlace, placeKey } from './workplaceModel.js';

const effectsOf = (levelSums) => Object.fromEntries(ENGINEER_SKILL_KEYS.map((key) => [key, resolveSkillEffect(key, levelSums[key] ?? 0)]));

// Šta država ima od fabrika grada sa datim ljudima: porez i profit (iste funkcije kao obračun prihoda, REQ-SW-1593),
// umanjeno za novac potreban da izabrana fabrika zadrži XP (razvoj ga pojeftinjuje, održavanje usporava pad).
function valueOfCity(city, factoryKey, levelSumsOf) {
  let upkeep = 0;
  const factories = city.factories.map((factory) => {
    const engineerEffects = effectsOf(levelSumsOf(factory.key));
    if (factory.key === factoryKey) {
      upkeep = resolveFactoryInvestmentCost(resolveFactoryXpDecay(factory.xp, combineDecayReduction(engineerEffects.maintenance, factory.energyDecayFactor)), engineerEffects.development);
    }
    return { level: factory.level, engineerEffects, automationShare: factory.automationShare };
  });
  const income = applyGovernmentIncome(resolveCityIncome(city.population, factories), city.bonuses);
  return income.taxIncome + income.factoryIncome - upkeep;
}

// Koliko bi baš ovaj inženjer dodao uz ljude koji su već tu. others: zbir nivoa po vještini bez njega.
function estimateFactoryEarnings({ place, engineer, others, levelSumsOf }) {
  const withHim = { ...others, [engineer.skill]: (others[engineer.skill] ?? 0) + resolveFactorySkillLevel(engineer) };
  const value = (own) => valueOfCity(place.data.city, place.key, (key) => (key === place.key ? own : levelSumsOf(key)));
  return value(withHim) - value(others);
}

const factoryWorkplaceType = Object.freeze({ type: FACTORY_TYPE, preference: 'practice', estimateEarnings: estimateFactoryEarnings });

// factories: [{ id, name, cityId, stateId, level, xp, isOccupied }]; cityById: Map(id -> { population });
// bonusesByState: Map(stateId -> bonusi vlade) kao u obračunu prihoda.
function createFactoryPlaces(factories, cityById, bonusesByState = new Map()) {
  const cities = new Map();
  return factories.map((factory) => {
    let city = cities.get(factory.cityId);
    if (!city) {
      city = { population: cityById.get(factory.cityId)?.population ?? 0, bonuses: bonusesByState.get(Number(factory.stateId)) ?? {}, factories: [] };
      cities.set(factory.cityId, city);
    }
    city.factories.push({ key: placeKey(FACTORY_TYPE, factory.id), level: factory.level, xp: factory.xp ?? 0, energyDecayFactor: factory.energyDecayFactor ?? 1, automationShare: factory.automationShare ?? 0 });
    return createPlace({ ...factory, type: FACTORY_TYPE, capacity: null, profession: null, data: { city } });
  });
}

export { createFactoryPlaces, estimateFactoryEarnings, factoryWorkplaceType };
