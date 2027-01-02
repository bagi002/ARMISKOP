import { FACTORY_XP_DECAY_RATE } from '../economy/factoryPolicy.js';
import { investmentCost, jobsLostOnDrop, xpToKeepLevel } from './industryPlannerMath.js';

// Čuvanje nivoa fabrika (REQ-SW-1516): isti račun i isti redoslijed kao cilj „Čuvanje nivoa“ ministra industrije.
const clampReduction = (value) => Math.max(0, Math.min(0.95, Number(value) || 0));

// Koliko novca po potezu nadoknađuje pad XP-a svih fabrika koje imaju nivo da izgube.
function resolveFactoryKeepPerTurn(factories) {
  return factories.filter((factory) => factory.level > 1)
    .reduce((sum, factory) => sum + investmentCost(factory, factory.xp * FACTORY_XP_DECAY_RATE * (1 - clampReduction(factory.decayReduction))), 0);
}

// Fabrike kojima novac ne stiže da sačuvaju nivo; ko čuva više radnih mjesta ima prednost, a ispred svih su prioritetni
// gradovi iz mandata ako ih pozivalac označi (isPriority).
function listUnkeptFactories(factories, money) {
  let left = Math.max(0, Number(money) || 0);
  return factories.map((factory) => ({ factory, cost: investmentCost(factory, xpToKeepLevel(factory)), jobs: factory.level > 1 ? jobsLostOnDrop(factory) : 0 }))
    .filter(({ cost }) => cost > 0)
    .sort((a, b) => Number(Boolean(b.factory.isPriority)) - Number(Boolean(a.factory.isPriority)) || b.jobs - a.jobs || a.cost - b.cost)
    .filter(({ cost }) => {
      if (cost > left + 1e-6) return true;
      left -= cost;
      return false;
    });
}

export { listUnkeptFactories, resolveFactoryKeepPerTurn };
