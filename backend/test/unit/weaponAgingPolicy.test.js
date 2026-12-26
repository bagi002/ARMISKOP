import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ARMY_WEAR_PROFILE,
  MARKET_OBSOLESCENCE_PROFILE,
  resolveArmyStackCondition,
  resolveConditionFactor,
  resolveMarketWeaponCondition,
  resolveRefitAfterModernization
} from '../../src/models/weaponAgingPolicy.js';
import { listTurnDates, reconstructArmyStack, reconstructMarketOriginal } from '../../src/models/weaponAgingLegacyModel.js';

function close(actual, expected, epsilon = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= epsilon, `${actual} != ${expected}`);
}

test('stanje vojske prati godisnje pojaseve i ne pada ispod donje granice', () => {
  close(resolveConditionFactor(0, ARMY_WEAR_PROFILE), 1);
  close(resolveConditionFactor(3, ARMY_WEAR_PROFILE), 1 - 0.015 / 4, 1e-9);
  close(resolveConditionFactor(120, ARMY_WEAR_PROFILE), 0.85);
  close(resolveConditionFactor(240, ARMY_WEAR_PROFILE), 0.55);
  close(resolveConditionFactor(300, ARMY_WEAR_PROFILE), 0.3);
  close(resolveConditionFactor(600, ARMY_WEAR_PROFILE), ARMY_WEAR_PROFILE.floor);
  close(resolveConditionFactor(120, MARKET_OBSOLESCENCE_PROFILE), 0.9);
  close(resolveConditionFactor(1200, MARKET_OBSOLESCENCE_PROFILE), MARKET_OBSOLESCENCE_PROFILE.floor);
});

test('stanje zavisi samo od starosti: cetiri poteza daju tacno godisnji gubitak, bez gomilanja', () => {
  const stack = { purchase_year: 1950, purchase_month: 1, refit_months: 0 };
  close(resolveArmyStackCondition(stack, { year: 1951, month: 1 }), 0.985);
  close(resolveArmyStackCondition(stack, { year: 1950, month: 10 }), 1 - 0.015 * 0.75, 1e-9);
  close(resolveArmyStackCondition({ purchaseYear: 1950, purchaseMonth: 1 }, { year: 1951, month: 1 }), 0.985);
  close(resolveMarketWeaponCondition({ listed_year: 1950, listed_month: 1 }, { year: 1951, month: 1 }), 0.99);
  close(resolveMarketWeaponCondition({ listed_year: null }, { year: 1990, month: 1 }), 1);
});

test('modernizacija podmladjuje do 4 godine, ali refit nikad ne prelazi starost stacka', () => {
  const date = { year: 1970, month: 1 };
  assert.equal(resolveRefitAfterModernization({ purchase_year: 1950, purchase_month: 1, refit_months: 0 }, date), 48);
  assert.equal(resolveRefitAfterModernization({ purchase_year: 1950, purchase_month: 1, refit_months: 48 }, date), 96);
  assert.equal(resolveRefitAfterModernization({ purchase_year: 1969, purchase_month: 1, refit_months: 0 }, date), 12);
  const old = { purchase_year: 1950, purchase_month: 1, refit_months: 48 };
  close(resolveArmyStackCondition(old, date), resolveConditionFactor(240 - 48, ARMY_WEAR_PROFILE));
});

test('legacy migracija rekonstruise bazne parametre i datum kupovine iz starih faktora po potezu', () => {
  const simulation = { current_year: 1953, current_month: 1, turn_number: 12 };
  const turnDates = listTurnDates(simulation);
  assert.deepEqual(turnDates[0], { year: 1950, month: 1 });
  assert.deepEqual(turnDates.at(-1), { year: 1953, month: 1 });

  const legacyMarketAttack = 100 * 0.975 ** 12;
  const marketRow = { attack: legacyMarketAttack, defense: legacyMarketAttack, health: legacyMarketAttack,
    listed_year: 1950, listed_month: 1, is_withdrawn: 0 };
  const original = reconstructMarketOriginal(marketRow, turnDates);
  close(original.attack, 100);

  const legacyStackAttack = 100 * 0.975 ** 5 * 0.95 ** 7;
  const stackRow = { attack: legacyStackAttack, defense: legacyStackAttack, health: legacyStackAttack,
    purchase_year: 1951, modernization_level: 0 };
  const result = reconstructArmyStack(stackRow, turnDates, { row: marketRow, original });
  assert.deepEqual(result.purchaseDate, { year: 1951, month: 4 });
  close(result.baseStats.attack, 100 * (1 - 0.01 * 15 / 12), 1e-4);

  const withoutMarket = reconstructArmyStack(stackRow, turnDates);
  assert.equal(withoutMarket.purchaseDate.year, 1951);
  assert.ok(withoutMarket.baseStats.attack > legacyStackAttack);
  assert.equal(reconstructArmyStack({ ...stackRow, purchase_year: null }, turnDates), null);
});
