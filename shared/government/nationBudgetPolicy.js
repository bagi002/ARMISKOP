import { STATE_BUDGET } from '../economy/stateBudgetPolicy.js';

// Priliv za ulaganje u svoju naciju (REQ-SW-935, Issue #423): poslije odluke premijera dio priliva prelazi u kasu
// Infrastruktura iskljucivo iz civilnih kasa. Vojska zadrzava tacno svoj procenat (REQ-SW-926, REQ-SW-927).
const NATION_BUDGET = Object.freeze({
  donors: Object.freeze([STATE_BUDGET.EDUCATION, STATE_BUDGET.INDUSTRY, STATE_BUDGET.FOREIGN]),
  // Kasa daje najvise polovinu priliva iznad svojih obaveza.
  donorShare: 0.5,
  // Pomak ne dize Infrastrukturu preko ovog procenta priliva.
  maxInfrastructurePercent: 30
});

// Obaveze se racunaju bez stanja kase: donator ne smije jesti ustedjevinu, jer bi njegove obaveze kasnije platila Vojska.
// Slobodan dio kase u p.p.; kasa sa namjenskom rezervom (prvi univerzitet) ne daje nista.
function donorRoom(line, running, incomeCycle) {
  if (!line || line.priority) return 0;
  const mandatory = Math.ceil((Math.max(0, Number(line.mandatory) || 0, Number(running) || 0) / incomeCycle) * 100 - 1e-6);
  return Math.max(0, Math.floor((line.share - mandatory) * NATION_BUDGET.donorShare));
}

// plan = rezultat planStateBudget ({ shares, lines, notes }); nation iz resolveNationGrowth + remainingCost ili null.
function applyNationBudget(plan, nation, { expectedIncome = 0, cycleTurns = 1, mandatoryNext = {} } = {}) {
  const incomeCycle = Math.max(0, Number(expectedIncome) || 0) * cycleTurns;
  if (!nation || !(nation.budgetPoints > 0) || incomeCycle <= 0) return plan;
  const key = STATE_BUDGET.INFRASTRUCTURE;
  const needed = Math.ceil((Math.max(0, Number(nation.remainingCost) || 0) / incomeCycle) * 100);
  const wanted = Math.min(nation.budgetPoints, needed, NATION_BUDGET.maxInfrastructurePercent - plan.shares[key]);
  const lineOf = new Map(plan.lines.map((line) => [line.key, line]));
  const room = new Map(NATION_BUDGET.donors.map((donor) => [donor, donorRoom(lineOf.get(donor), (mandatoryNext[donor] ?? 0) * cycleTurns, incomeCycle)]));
  const shares = { ...plan.shares };
  const cuts = {};
  let moved = 0;
  while (moved < wanted) {
    const [donor, free] = [...room].sort((left, right) => right[1] - left[1])[0];
    if (free <= 0) break;
    room.set(donor, free - 1);
    shares[donor] -= 1;
    cuts[donor] = (cuts[donor] ?? 0) + 1;
    shares[key] += 1;
    moved += 1;
  }
  if (moved <= 0) return plan;
  const reason = `ulaganje u svoju naciju (${nation.sharePercent.toFixed(1)}% stanovnika gradova): +${moved}% priliva`;
  const lines = plan.lines.map((line) => ({
    ...line, share: shares[line.key], reasons: line.key === key ? [reason, ...line.reasons] : line.reasons
  }));
  const note = `Naša nacija nema većinu u gradovima države: Infrastruktura dobija +${moved}% priliva iz civilnih kasa, Vojska ostaje ${shares[STATE_BUDGET.MILITARY]}%.`;
  return { ...plan, shares, lines, notes: [...plan.notes, note], nationShift: { points: moved, cuts } };
}

// Procenti bez pomaka prethodnog ciklusa: inercija i zelje narednog budzeta racunaju se kao da pomaka nije bilo, inace
// bi Vojska posredno gubila udio. Rucno promijenjeni procenti se ne diraju.
function removeNationShift(shares, previousCycle) {
  const shift = previousCycle?.applied ? previousCycle.decision?.nationShift : null;
  const decided = previousCycle?.decision?.shares ?? {};
  if (!shift || Object.keys(shares).some((key) => shares[key] !== decided[key])) return shares;
  const base = { ...shares, [STATE_BUDGET.INFRASTRUCTURE]: shares[STATE_BUDGET.INFRASTRUCTURE] - shift.points };
  Object.entries(shift.cuts).forEach(([key, value]) => { base[key] += value; });
  return base;
}

export { NATION_BUDGET, applyNationBudget, removeNationShift };
