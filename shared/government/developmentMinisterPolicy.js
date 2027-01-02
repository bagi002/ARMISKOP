import {
  DEVELOPMENT_COMPANY_TYPES,
  isDevelopmentCompanyTypeUnlocked,
  resolveDevelopmentCompanyBuildCost,
  resolveDevelopmentCompanyIncome,
  resolveDevelopmentCompanyInvestmentCost,
  resolveDevelopmentCompanySeats,
  resolveDevelopmentEngineerIncome,
  withResearchNetwork
} from '../economy/index.js';
import { limitPerkGain, resolveDevelopmentPerkGain } from './developmentPerkValue.js';
import { FACTORY_XP_DECAY_RATE, resolveFactoryLevelThreshold } from '../economy/factoryPolicy.js';

// Projekti ministra industrije za razvojne kompanije (REQ-SW-1639). Otvara se samo onoliko mjesta koliko inženjera
// stvarno čeka posao (pool), pa ponuda postoji i kad nema slobodnih radnika.
// city: { id, isOccupied, hasUniversity, computing, techLevels, developmentCompanies: [{ id, name, typeKey, level, xp, engineers }] }.
const freeSeats = (company) => Math.max(0, resolveDevelopmentCompanySeats(company.level) - company.engineers.length);

// Inženjeri koji će doći na slobodna mjesta postojećih kompanija više ne računaju se za nova.
function trimPool(cities, pool) {
  const taken = cities.filter((city) => !city.isOccupied)
    .flatMap((city) => city.developmentCompanies ?? []).reduce((sum, company) => sum + freeSeats(company), 0);
  return [...pool].sort((left, right) => right.level - left.level).slice(taken);
}

// Koliko bi donijeli najbolji kandidati za `seats` novih mjesta.
function bestFill(pool, { typeKey, level, computing, seats, networkShare = 0 }) {
  const scored = pool.map((engineer) => ({
    engineer,
    income: resolveDevelopmentEngineerIncome({
      typeKey, companyLevel: level, engineerLevel: engineer.level, profession: engineer.profession, computing, networkShare
    })
  })).sort((left, right) => right.income - left.income).slice(0, seats);
  return { engineers: scored.map((entry) => entry.engineer), income: scored.reduce((sum, entry) => sum + entry.income, 0) };
}

const upkeepOfXp = (xp, decayFactor = 1) => resolveDevelopmentCompanyInvestmentCost(xp * FACTORY_XP_DECAY_RATE * decayFactor);

function levelUpOption(city, company, pool) {
  const level = company.level + 1;
  const xp = Math.max(1, Math.ceil(resolveFactoryLevelThreshold(level) / (1 - FACTORY_XP_DECAY_RATE * (city.decayFactor ?? 1)) ** 2 - company.xp));
  const seats = resolveDevelopmentCompanySeats(level) - Math.max(company.engineers.length, resolveDevelopmentCompanySeats(company.level));
  const fill = bestFill(pool, { typeKey: company.typeKey, level, computing: city.computing, seats, networkShare: company.networkShare });
  const raised = resolveDevelopmentCompanyIncome({ ...company, level }, city.computing)
    - resolveDevelopmentCompanyIncome(company, city.computing);
  const after = city.developmentCompanies.map((entry) => (entry === company
    ? { ...entry, level, engineers: [...entry.engineers, ...fill.engineers] } : entry));
  const gain = raised + fill.income
    + limitPerkGain(resolveDevelopmentPerkGain(city, city.developmentCompanies, after), raised + fill.income);
  const upkeep = upkeepOfXp(resolveFactoryLevelThreshold(level) - resolveFactoryLevelThreshold(company.level), city.decayFactor ?? 1);
  return {
    kind: 'invest', cityId: city.id, company, xp, cost: resolveDevelopmentCompanyInvestmentCost(xp), gain, net: gain - upkeep,
    engineers: fill.engineers, level
  };
}

function buildOption(city, pool) {
  if (!city.hasUniversity) return null;
  const count = city.developmentCompanies.length;
  const options = DEVELOPMENT_COMPANY_TYPES.filter((type) => isDevelopmentCompanyTypeUnlocked(type, city.techLevels)).map((type) => {
    const added = { typeKey: type.key, level: 1, engineers: [] };
    const networkShare = withResearchNetwork([...city.developmentCompanies, added]).at(-1).networkShare;
    const fill = bestFill(pool, { typeKey: type.key, level: 1, computing: city.computing, seats: resolveDevelopmentCompanySeats(1), networkShare });
    const perkGain = limitPerkGain(
      resolveDevelopmentPerkGain(city, city.developmentCompanies, [...city.developmentCompanies, { ...added, engineers: fill.engineers }]),
      fill.income
    );
    const cost = resolveDevelopmentCompanyBuildCost(type.key, count);
    return {
      kind: 'build', cityId: city.id, typeKey: type.key, typeLabel: type.label, cost, gain: fill.income + perkGain,
      net: fill.income + perkGain,
      engineers: fill.engineers, level: 1
    };
  });
  return options.sort((left, right) => right.net / right.cost - left.net / left.cost)[0] ?? null;
}

// Redom najisplativiji korak; primijenjeni korak mijenja gradove i skida inženjere koje je uzeo.
function planDevelopmentSteps(inputCities, inputPool, { maxSteps = 40, accept = () => true, onStep = () => {} } = {}) {
  const cities = inputCities.filter((city) => !city.isOccupied).map((city) => ({
    ...city,
    developmentCompanies: withResearchNetwork((city.developmentCompanies ?? []).map((company) => ({ ...company, engineers: [...(company.engineers ?? [])] })))
  }));
  let pool = trimPool(cities, inputPool);
  const steps = [];
  while (pool.length > 0 && steps.length < maxSteps) {
    const options = cities.flatMap((city) => [
      // Tek otvorena kompanija nema ID, pa se u istom potezu ne ulaže u nju.
      ...city.developmentCompanies.filter((company) => !company.isNew).map((company) => levelUpOption(city, company, pool)),
      buildOption(city, pool)
    ]).filter((option) => option && option.net > 0 && option.engineers.length > 0 && accept(option));
    // "Prvo ovdje" iz mandata ide ispred isplativijeg grada.
    const priority = new Set(cities.filter((city) => city.isPriority).map((city) => city.id));
    const best = options.sort((left, right) => Number(priority.has(right.cityId)) - Number(priority.has(left.cityId))
      || right.net / right.cost - left.net / left.cost)[0];
    if (!best) break;
    const city = cities.find((entry) => entry.id === best.cityId);
    if (best.kind === 'build') {
      city.developmentCompanies.push({
        id: null, isNew: true, typeKey: best.typeKey, name: best.typeLabel, level: 1, xp: 0, engineers: [...best.engineers]
      });
    } else {
      best.company.level = best.level;
      best.company.xp += best.xp;
      best.company.engineers.push(...best.engineers);
    }
    city.developmentCompanies = withResearchNetwork(city.developmentCompanies);
    const used = new Set(best.engineers);
    pool = pool.filter((engineer) => !used.has(engineer));
    steps.push(best);
    onStep(best);
  }
  return steps;
}

export { planDevelopmentSteps };
