import { eur } from '../defense/defensePlanService.js';
import { unpaidAid } from '../finance/capitalNeedService.js';

// Pomoć koju je premijer odobrio budžetom (REQ-SW-1525): ministar spoljnih poslova je daje čim kasa pokrije obaveze
// sljedećeg poteza i cijeli iznos, redom kojim najviše smanjuje opasnost.
function planApprovedAid(world, finance, decision) {
  const waiting = unpaidAid(decision).filter((entry) => !world.enemies.has(entry.targetId));
  if (!waiting.length) return { actions: [], skipped: [], notes: ['Budžet nema neisplaćene pomoći drugim državama.'] };
  const actions = [];
  let free = finance.foreignBalance - finance.foreignMandatory;
  for (const { targetId, amount } of waiting) {
    if (amount > free) break;
    free -= amount;
    const name = world.stateNames.get(targetId) ?? `Država ${targetId}`;
    actions.push({
      cycleId: decision.cycleId, amount, target: { stateId: targetId, name },
      reason: `Pomoć ${eur(amount)} državi ${name} (odnos ${Math.round(world.relationOf(world.stateId, targetId))}, po budžetu vlade)`
    });
  }
  const next = waiting[actions.length];
  return { actions, skipped: [], notes: next ? [`Pomoć ${eur(next.amount)} čeka dok se novac ne skupi.`] : [] };
}

export { planApprovedAid };
