import { FACTORY_XP_DECAY_RATE } from '../economy/factoryPolicy.js';
import { resolveCityIncome } from '../economy/employmentPolicy.js';
import { resolveSkillEffect } from '../education/engineerSkillPolicy.js';

// Koliko inženjer po potezu donosi na sadašnjem mjestu (REQ-SW-1669), istim računom kojim ministar obrazovanja
// vrijednuje inženjera u fabrici. Nova vrsta radnog mjesta dodaje se u PLACES.

// Koliko po potezu vrijedi puna vještina u fabrici; razvoj i održavanje štede XP koji fabrika svakako mora da kupi.
function skillBases(city, factory, profit, laborTight) {
  const wear = (factory.xp ?? 0) * FACTORY_XP_DECAY_RATE * (factory.xpPointCost ?? 0);
  return { productivity: profit, rationalization: laborTight ? profit : profit * 0.1, development: wear, maintenance: wear };
}

function factoryValue(engineer, { cities, laborTight = false }) {
  for (const city of cities) {
    const index = city.isOccupied ? -1 : city.factories.findIndex((factory) => factory.id === engineer.factoryId);
    if (index < 0) continue;
    const factory = city.factories[index];
    const profit = resolveCityIncome(city.population, city.factories).profitByFactory[index] ?? 0;
    const held = factory.engineerEffects?.levelSums?.[engineer.skill] ?? 0;
    const added = resolveSkillEffect(engineer.skill, held) - resolveSkillEffect(engineer.skill, Math.max(0, held - engineer.level));
    return Math.max(0, (skillBases(city, factory, profit, laborTight)[engineer.skill] ?? 0) * added);
  }
  return 0;
}

const PLACES = Object.freeze([
  Object.freeze({ holds: (engineer) => engineer.factoryId != null, value: factoryValue })
]);

// context: { cities: [{ population, isOccupied, factories }], laborTight }. Bez mjesta inženjer ne donosi ništa.
function resolveWorkplaceValue(engineer, context) {
  return PLACES.find((place) => place.holds(engineer))?.value(engineer, context) ?? 0;
}

export { resolveWorkplaceValue, skillBases };
