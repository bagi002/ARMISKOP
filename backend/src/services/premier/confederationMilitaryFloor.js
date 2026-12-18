import {
  applyMilitaryFloor, describeMilitaryFloor, resolveMilitaryFloorReference
} from '../../../../shared/confederation/index.js';
import { listBudgetCycles } from '../../repositories/premier/budgetCycleRepository.js';

// KF cuva vojni budzet kada prihod padne (Issue #360, REQ-SW-885): poredi se sa prethodnim primijenjenim ciklusom.
async function applyConfederationMilitaryFloor(stateId, input, plan) {
  if (!input.isConfederation) return plan;
  const [previous] = await listBudgetCycles(stateId, 1);
  const reference = resolveMilitaryFloorReference(previous);
  const { shares, floor } = applyMilitaryFloor(plan, {
    reference, expectedIncome: input.expectedIncome, cycleTurns: input.cycleTurns
  });
  if (!floor) return plan;
  const lines = plan.lines.map((line) => ({ ...line, share: shares[line.key] }));
  return { ...plan, shares, lines, notes: [...plan.notes, `${describeMilitaryFloor(floor)}.`], militaryFloor: floor };
}

export { applyConfederationMilitaryFloor };
