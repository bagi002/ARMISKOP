import test from 'node:test';
import assert from 'node:assert/strict';
import { canChangeCityCapital, factoryInvestmentCost, resolveArmyReadiness, summarizeArmyCardDetail } from '../../../frontend/src/utils/stateSectionDetailsUi.js';
import { resolveFactoryInvestmentCost } from '../../../shared/economy/index.js';
import { readCityDirectory, filterStateCities } from '../../../frontend/src/utils/stateCityDirectory.js';

// Pravila akcija i rubni slucajevi taska 36; bez servera i baze.
test('glavni grad: vlasnik konfederacije moze izabrati clanicu, okupiran i postojeci glavni su zabranjeni', () => {
  const state = { id: 1, canChangeCapital: true };
  const city = { stateId: 2, isCapital: false, isOccupied: false };
  assert.equal(canChangeCityCapital(state, city, (id) => id === 1), true);
  assert.equal(canChangeCityCapital(state, city, (id) => id === 2), false);
  assert.equal(canChangeCityCapital(state, { ...city, isOccupied: true }, () => true), false);
  assert.equal(canChangeCityCapital(state, { ...city, isCapital: true }, () => true), false);
  assert.equal(canChangeCityCapital({ ...state, canChangeCapital: false }, city, () => true), false);
});

test('grupna cijena koristi popust pojedinacne fabrike i faktor vlade, prazna lista ne kosta', () => {
  const factories = [{ engineerEffects: { development: 20 } }, {}];
  const state = { governmentCostFactors: { factoryXp: 0.8 } };
  const expected = 0.8 * (resolveFactoryInvestmentCost(50, 20) + resolveFactoryInvestmentCost(50, 0));
  assert.equal(factoryInvestmentCost(state, factories, 50), expected);
  assert.equal(factoryInvestmentCost({}, [], 50), 0);
});

test('popuna broji samo vojnike sa puskom; bez ljudstva nema laznog procenta', () => {
  assert.equal(resolveArmyReadiness({ personnel: 200, soldiers: 120 }), 60);
  assert.equal(resolveArmyReadiness({ personnel: 0, soldiers: 0 }), null);
  assert.equal(resolveArmyReadiness({ personnel: 100, soldiers: 150 }), 100);
  assert.equal(resolveArmyReadiness({}), null);
});

test('gradovi: kartice su podrazumijevane, eksplicitni URL tabele ostaje; filter i pretraga rade zajedno', () => {
  assert.equal(readCityDirectory(new URLSearchParams()).view, 'cards');
  assert.equal(readCityDirectory(new URLSearchParams('view=table')).view, 'table');
  assert.equal(readCityDirectory(new URLSearchParams('view=cards')).view, 'cards');
  const cities = [{ id: 1, name: 'A', population: 100, isOccupied: true }, { id: 2, name: 'B', population: 200, isOccupied: false }];
  assert.deepEqual(filterStateCities(cities, { filter: 'occupied', sort: 'population', query: 'a' }).map((city) => city.id), [1]);
  assert.deepEqual(filterStateCities(cities, { filter: 'occupied', sort: 'population', query: 'b' }), []);
});

test('detalji vojske: vise jedinica u istoj bitci daje jednu aktivnu bitku', () => {
  assert.deepEqual(summarizeArmyCardDetail({ personnel: 100, soldiers: 75, groups: [
    { engagedBattleId: 2 }, { engagedBattleId: 2 }, { engagedBattleId: 3 }, { engagedBattleId: null }
  ] }), { readiness: 75, activeBattleCount: 2 });
  assert.deepEqual(summarizeArmyCardDetail({ personnel: 0, soldiers: 0, groups: [] }), { readiness: null, activeBattleCount: 0 });
});
