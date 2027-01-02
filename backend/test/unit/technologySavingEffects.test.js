import assert from 'node:assert/strict';
import test from 'node:test';
import {
  combineDecayReduction, decayScienceCenterXp, resolveScienceCenterProgress, resolveTechnologyEffects
} from '../../../shared/science/index.js';
import { resolveCityDeaths, resolveWorldBirths, resolveDevelopmentCompanyProgress } from '../../../shared/economy/index.js';
import { resolveFactoryDecayReduction } from '../../../shared/government/index.js';
import { summarizeArmyUpkeep } from '../../../shared/weapons/armyReadinessPolicy.js';
import { resolveCityPopulationTurn } from '../../src/models/simulationCityPopulationTurnModel.js';

test('bez tehnologije svi učinci štednje su neutralni', () => {
  const effects = resolveTechnologyEffects();
  assert.deepEqual({ ...effects }, { constructionCostFactor: 1, decayFactor: 1, mortalityFactor: 1, armyCostFactor: 1 });
});

test('svaka grana štedi 1 ÷ (1 + udio × nivo)', () => {
  const effects = resolveTechnologyEffects({ construction: 5, energy: 4, medicine: 10, military: 10 });
  assert.equal(effects.constructionCostFactor, 1 / (1 + 0.035 * 5));
  assert.equal(effects.decayFactor, 1 / (1 + 0.12 * 4));
  assert.ok(effects.mortalityFactor < 1 && effects.armyCostFactor < 1);
});

test('energetika usporava pad fabrika, centara i razvojnih kompanija', () => {
  const { decayFactor } = resolveTechnologyEffects({ energy: 4 });
  assert.equal(resolveFactoryDecayReduction(0, {}, decayFactor), 1 - decayFactor);
  assert.equal(combineDecayReduction(0.2, decayFactor), 1 - 0.8 * decayFactor);
  assert.ok(decayScienceCenterXp(1000, decayFactor) > decayScienceCenterXp(1000));
  assert.ok(resolveScienceCenterProgress(1000, 20, decayFactor).xpDecay < resolveScienceCenterProgress(1000, 20).xpDecay);
  assert.ok(resolveDevelopmentCompanyProgress(1000, decayFactor).xpDecay < resolveDevelopmentCompanyProgress(1000).xpDecay);
});

test('vojna tehnika smanjuje održavanje u zbiru', () => {
  const stacks = [{ price: 100, quantity: 10 }];
  const { armyCostFactor } = resolveTechnologyEffects({ military: 10 });
  assert.equal(summarizeArmyUpkeep(stacks, armyCostFactor).perTurn, summarizeArmyUpkeep(stacks).perTurn * armyCostFactor);
});

// Rođeni su zajednički za svijet: medicina jedne države ne smije smanjiti rođene drugoj.
test('medicina smanjuje umrle samo svojoj državi i ne dira broj rođenih', () => {
  const cities = [{ id: 1, stateId: 1, population: 100000 }, { id: 2, stateId: 2, population: 100000 }];
  const incomes = cities.map(() => ({ unemployed: 0, taxIncome: 0, factoryIncome: 0 }));
  const occupations = cities.map((city) => ({ isOccupied: false, officialStateId: city.stateId }));
  const turn = (technologyEffects) => resolveCityPopulationTurn({
    cities, incomes, occupations, births: [700, 700], compositionsByCityId: new Map(),
    nationalityByState: new Map([[1, 1], [2, 2]]), technologyEffects
  }).cities;
  const plain = turn(null);
  const healed = turn((stateId) => resolveTechnologyEffects(stateId === 1 ? { medicine: 10 } : {}));
  assert.ok(healed[0].population > plain[0].population);
  assert.equal(healed[1].population, plain[1].population);
  const deaths = cities.reduce((sum, city) => sum + resolveCityDeaths(city.population), 0);
  assert.equal(resolveWorldBirths(200000, deaths), deaths + 200);
});
