import { resolveFactoryBuildCost, resolveFactoryLevelThreshold } from '../../economy/factoryPolicy.js';
import { resolveCityIncome } from '../../economy/employmentPolicy.js';
import { effectiveDecayRate, withExtraEngineer } from '../industryPlannerMath.js';
import { planDevelopmentSteps } from '../developmentMinisterPolicy.js';
import { offerFromProjects } from './offerCurve.js';

// Ponuda ministra industrije (REQ-SW-1523): dodatni prihod grada sa stvarnim brojem radnika, minus trajno čuvanje XP-a.
// Projekti jednog grada se broje redom, od stanja u kojem sve fabrike slabe: ako nijedna ne dobije novac, slabe sve
// zajedno, pa se čuvanje ne smije računati kao da ostale fabrike ostaju jake. Dok radnika fali, ministar ne otvara nove
// fabrike (REQ-SW-1121), pa ih tada i ne nudi.
const LEVEL_STEPS = 6;
const NEW_FACTORIES = 4;

function cityProduct(city) {
  const income = resolveCityIncome(city.population, city.factories);
  return income.taxIncome + income.factoryIncome;
}

// Cijena prelaza sa nivoa na sljedeći.
function levelCost(factory, level) {
  return (resolveFactoryLevelThreshold(level + 1) - resolveFactoryLevelThreshold(level)) * factory.xpPointCost;
}

// Sljedeći korak jedne fabrike: čuvanje postojećeg nivoa ili novi nivo. state = { factory, level, top }.
function factoryStep(state, cycleTurns) {
  const { factory, level } = state;
  const step = levelCost(factory, level);
  const upkeep = step * effectiveDecayRate(factory);
  if (level < factory.level) {
    const cost = factory.xp * effectiveDecayRate(factory) * factory.xpPointCost * cycleTurns;
    return { cost, part: Math.min(1, cost / step), upkeep, what: 'čuvanje nivoa fabrika', keeps: true };
  }
  if (level >= factory.level + LEVEL_STEPS) return null;
  const cost = level === factory.level ? Math.max(1, resolveFactoryLevelThreshold(level + 1) - factory.xp) * factory.xpPointCost : step;
  return { cost, part: 1, upkeep, what: 'viši nivo fabrika' };
}

// Sljedeći korak koji po EUR donosi manje nego onaj poslije njega nudi se zajedno s njim.
function pushMerged(projects, project) {
  let next = project;
  while (projects.length && next.value / next.cost > projects.at(-1).value / projects.at(-1).cost) {
    const last = projects.pop();
    next = {
      cost: last.cost + next.cost, value: last.value + next.value, gain: last.gain + next.gain,
      what: last.cost > next.cost ? last.what : next.what
    };
  }
  projects.push(next);
}

function planCity(city, { discount, cycleTurns, newFactories, spare }) {
  const states = city.factories.map((factory) => ({ factory, level: factory.level > 1 ? factory.level - 1 : factory.level }));
  const built = [];
  const factoriesNow = () => [...states.map(({ factory, level }) => ({ ...factory, level })), ...built];
  const productOf = (factories) => cityProduct({ ...city, factories });
  const projects = [];
  let product = productOf(factoriesNow());
  const limit = states.length * (LEVEL_STEPS + 1) + newFactories;
  for (let count = 0; count < limit; count += 1) {
    const now = factoriesNow();
    let best = null;
    const consider = (option) => { if (option.net > 0 && (!best || option.value / option.cost > best.value / best.cost)) best = option; };
    states.forEach((state, index) => {
      const step = factoryStep(state, cycleTurns);
      if (!step) return;
      // Viši nivo od današnjeg otvara i mjesto za inženjera koji čeka posao.
      const engineer = step.keeps ? null : spare[0];
      const next = productOf(now.map((entry, at) => (at === index ? withExtraEngineer({ ...entry, level: state.level + 1 }, engineer) : entry)));
      const net = next - product - step.upkeep;
      consider({ ...step, net, value: (net * step.part) / discount, apply: () => {
          state.level += 1;
          if (engineer) {
            state.factory = withExtraEngineer(state.factory, engineer);
            spare.shift();
          }
          product = next;
        }
      });
    });
    if (built.length < newFactories) {
      const factory = { level: 1, xp: 0, engineerEffects: {} };
      const next = productOf([...now, factory]);
      const net = next - product;
      consider({
        cost: resolveFactoryBuildCost(now.length) * (city.buildCostFactor ?? 1), net, value: net / discount, what: 'nove fabrike', apply: () => { built.push(factory); product = next; }
      });
    }
    if (!best) break;
    best.apply();
    // Obećanje (REQ-SW-1527) je novi prihod; čuvanje nivoa ga ne povećava.
    pushMerged(projects, { cost: best.cost, value: best.value, gain: best.keeps ? 0 : best.net, what: best.what });
  }
  return projects;
}

function planIndustryOffer({ cities = [], discount, cycleTurns, budget, laborTight = false }) {
  const terms = { discount, cycleTurns, newFactories: laborTight ? 0 : NEW_FACTORIES };
  const open = cities.filter((city) => !city.isOccupied);
  const pool = open.flatMap((city) => city.waitingEngineers ?? []);
  // Razvojne kompanije (REQ-SW-1639) uzimaju inženjere prve; jedan inženjer se ne računa na dva mjesta.
  const developments = planDevelopmentSteps(open, pool);
  const taken = new Set(developments.flatMap((step) => step.engineers));
  const spare = pool.filter((engineer) => !taken.has(engineer)).sort((left, right) => right.level - left.level);
  const developmentProjects = developments.map((step) => ({
    cost: step.cost, value: step.net / discount, gain: step.net, what: 'razvojne kompanije'
  }));
  return offerFromProjects([...open.flatMap((city) => planCity(city, { ...terms, spare })), ...developmentProjects], budget);
}

export { cityProduct, planIndustryOffer };
