import assert from 'node:assert/strict';
import test from 'node:test';
import { buildBattleCategoryLossRows } from '../../../frontend/src/utils/simulationBattleUi.js';

function side(categoryTotals, lossesByCategory) {
  return {
    categoryTotals,
    losses: { byCategory: lossesByCategory }
  };
}

test('prikaz gubitaka sabira samo kolicinu po kategoriji i strani', () => {
  const categories = [
    { category: 'tanks', label: 'Tenkovi' },
    { category: 'aircraft', label: 'Avioni' }
  ];
  const attacker = side(categories, {
    tanks: { quantity: 3, points: 150 },
    aircraft: { quantity: 1, points: 500 }
  });
  const defender = side(categories, {
    tanks: { quantity: 7, points: 350 },
    aircraft: { quantity: 0, points: 0 }
  });

  assert.deepEqual(buildBattleCategoryLossRows(attacker, defender), [
    {
      category: 'tanks',
      label: 'Tenkovi',
      attackerLostQuantity: 3,
      defenderLostQuantity: 7
    },
    {
      category: 'aircraft',
      label: 'Avioni',
      attackerLostQuantity: 1,
      defenderLostQuantity: 0
    }
  ]);
});

test('nedostajuci kategorijski gubitak prikazuje se kao nula', () => {
  const attacker = side([{ category: 'pvo', label: 'PVO' }], {});
  const defender = side([], {});

  assert.deepEqual(buildBattleCategoryLossRows(attacker, defender), [
    {
      category: 'pvo',
      label: 'PVO',
      attackerLostQuantity: 0,
      defenderLostQuantity: 0
    }
  ]);
});

test('detalj bitke broji helikoptere oborene kopnenom vatrom po strani', async () => {
  const { countGroundFireHelicopterLosses } = await import('../../../frontend/src/utils/simulationBattleUi.js');

  assert.deepEqual(
    countGroundFireHelicopterLosses([
      { side: 'defender', category: 'helicopters', domain: 'ground', lostQuantity: 2 },
      { side: 'defender', category: 'helicopters', domain: 'air', lostQuantity: 1 },
      { side: 'attacker', category: 'tanks', domain: 'ground', lostQuantity: 4 }
    ]),
    { attacker: 0, defender: 2 }
  );
  assert.deepEqual(countGroundFireHelicopterLosses(), { attacker: 0, defender: 0 });
});
