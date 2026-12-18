import { BALANCE_CREDIT, capReclaimDesire, resolveCycleMandatory } from '../../../../shared/government/index.js';
import { STATE_BUDGET } from '../../../../shared/economy/index.js';

// Tezina kase Vojska dok protivnik drzi gradove drzave (REQ-SW-927). Obavezno svih kasa i dalje ide prvo, a u miru
// zelja je ogranicena da vojska ne predje 80% priliva. U ratu ostaju ratna pravila zelje.
function applyReclaimBudget(world, input, armament) {
  if (!armament || !input.situation) return input;
  const key = STATE_BUDGET.MILITARY;
  const factors = { ...input.situation.factors };
  factors[key] = Math.round((factors[key] ?? 1) * armament.budgetFactor * 100) / 100;
  const reason = `protivnik drzi nase gradove (${armament.cityIds.length}): vojska x${armament.budgetFactor}`;
  const adjusted = { ...input, situation: { ...input.situation, factors, reasons: [...(input.situation.reasons ?? []), reason] } };
  if (world.enemies?.size) return adjusted;
  const { cycleTurns, mandatoryNext, balances, proposals } = input;
  const spare = Math.max(0, balances[key] - Math.max(0, mandatoryNext[key]) * cycleTurns);
  const desired = capReclaimDesire({
    desired: proposals[key].desired,
    mandatoryCycle: resolveCycleMandatory(mandatoryNext[key], balances[key], cycleTurns),
    balanceCredit: spare * BALANCE_CREDIT,
    incomeCycle: Math.max(0, input.expectedIncome) * cycleTurns
  });
  return { ...adjusted, proposals: { ...proposals, [key]: { ...proposals[key], desired } } };
}

export { applyReclaimBudget };
