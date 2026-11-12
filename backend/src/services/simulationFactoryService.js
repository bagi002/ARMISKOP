import { flattenCityFactories, presentFactoryLimits } from '../models/simulationCityModel.js';
import { withConfederationFilterStates } from '../repositories/simulationConfederationFilterRepository.js';
import { listPresentedCities, loadEconomySimulation } from './simulationEconomyService.js';

function summarizeFactories(factories) {
  return factories.reduce((sum, factory) => ({
    factoryCount: sum.factoryCount + 1,
    levelTotal: sum.levelTotal + factory.level,
    workers: sum.workers + factory.workers,
    capacity: sum.capacity + factory.capacity,
    profit: sum.profit + factory.profit,
    xpDecay: sum.xpDecay + factory.xpDecay,
    decliningCount: sum.decliningCount + (factory.dropsNextTurn ? 1 : 0)
  }), { factoryCount: 0, levelTotal: 0, workers: 0, capacity: 0, profit: 0, xpDecay: 0, decliningCount: 0 });
}

// Sve fabrike svih drzava sa gradom, drzavom, nivoom, XP napretkom i procenom profita.
async function getSimulationFactoriesRecord(simulationIdValue) {
  const simulation = await loadEconomySimulation(simulationIdValue);
  const factories = flattenCityFactories(await listPresentedCities(simulation.id));
  const states = new Map();
  factories.forEach((factory) => {
    if (!states.has(factory.stateId)) states.set(factory.stateId, { id: factory.stateId, name: factory.stateName, color: factory.stateColor });
  });
  return {
    simulation,
    summary: summarizeFactories(factories),
    states: await withConfederationFilterStates(simulation.id, [...states.values()]),
    limits: presentFactoryLimits(),
    factories
  };
}

export { getSimulationFactoriesRecord, summarizeFactories };
