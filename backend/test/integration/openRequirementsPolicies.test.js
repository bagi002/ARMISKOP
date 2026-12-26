import assert from 'node:assert/strict';
import test from 'node:test';
import { findMovedDefaultGroup, resolveMovedGroupIds } from '../../src/repositories/simulationArmyCrossGroupTransferRepository.js';
import { buildUnPolicyForMember } from '../../src/repositories/simulationUnPolicyRules.js';
import { createHoldingDistributionAllocator } from '../../src/repositories/simulationArmyWeaponRelocation.js';
import { normalizeCrossArmyWeaponBatchTransferPayload } from '../../src/services/simulationArmyCrossTransferValidation.js';
import {
  resolveGrossTerritoryIncome,
  resolvePercentageContribution
} from '../../src/services/territoryIncomePolicy.js';

test('procentualni doprinos se racuna od bruto prihoda, bez obzira na saldo', () => {
  const grossIncome = resolveGrossTerritoryIncome(5);
  const largerGrossIncome = resolveGrossTerritoryIncome(500);
  const negativeBudget = -25;

  assert.equal(grossIncome, 10);
  assert.equal(resolvePercentageContribution(grossIncome, 10), 1);
  assert.equal(largerGrossIncome, 1000);
  assert.equal(resolvePercentageContribution(largerGrossIncome, 10), 100);
  assert.equal(negativeBudget - resolvePercentageContribution(grossIncome, 10), -26);
  assert.notEqual(resolvePercentageContribution(largerGrossIncome, 10), (largerGrossIncome - 200) * 0.1);
});

test('sankcijska UN taksa se sabira sa redovnom kada je limit prekrsen', () => {
  const resolutions = [
    { id: 1, resolution_number: 1000, title: 'Redovna taksa' },
    { id: 2, resolution_number: 1001, title: 'Limit teritorija' }
  ];
  const rulesByResolutionId = new Map([
    [1, [{ kind: 'restriction', type: 'un_tax', amount: 10 }]],
    [
      2,
      [
        { kind: 'limit', type: 'territory_limit', amount: 5 },
        { kind: 'sanction', type: 'un_tax', amount: 4 }
      ]
    ]
  ]);
  const metrics = { territory: 8, armyPoints: 0, categoryQuantities: new Map() };

  const { policy } = buildUnPolicyForMember(resolutions, rulesByResolutionId, metrics);

  assert.equal(policy.unTaxPercent, 14);
});

test('batch plan odbija dupli stack i raspodelu deli kroz sve chunk-ove', () => {
  assert.throws(
    () => normalizeCrossArmyWeaponBatchTransferPayload({
      targetArmyId: 2,
      targetGroupId: 3,
      transfers: [
        { stackId: 7, quantity: 2 },
        { stackId: 7, quantity: 1 }
      ]
    }),
    /isti stack/
  );

  const allocate = createHoldingDistributionAllocator([
    { groupId: 10, quantity: 4 },
    { groupId: 11, quantity: 2 }
  ]);

  assert.deepEqual(allocate(3), [{ groupId: 10, quantity: 3 }]);
  assert.deepEqual(allocate(3), [
    { groupId: 10, quantity: 1 },
    { groupId: 11, quantity: 2 }
  ]);
});

test('transfer roditelja je zabranjen kada podstablo sadrzi default grupu', () => {
  const groupRows = [
    { id: 1, parent_group_id: null, is_default: 0 },
    { id: 2, parent_group_id: 1, is_default: 0 },
    { id: 3, parent_group_id: 2, is_default: 1 }
  ];
  const movedGroupIds = resolveMovedGroupIds(groupRows, 1);

  assert.deepEqual(movedGroupIds, [1, 2, 3]);
  assert.equal(findMovedDefaultGroup(groupRows, movedGroupIds).id, 3);
});
