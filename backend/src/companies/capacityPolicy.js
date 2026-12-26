import { CAPACITY_RULES } from './companyConstants.js';
import { resolveInvestmentForPoints, resolveReferenceProduct } from './productCostPolicy.js';

// Kapacitet (plan 5.6, 6.4): prosirenje u tri scenarija, zbirni limit rasta i stanja linija.
function resolveGrowthRoom(lines, currentTurn, capShare = CAPACITY_RULES.growthCapPerFourTurns) {
  const turn = Number(currentTurn);
  const active = lines.filter((line) => line.state !== 'sold');
  const recent = active.filter((line) => Number(line.createdTurn ?? -99) > turn - 4);
  const baseline = active.reduce((sum, line) => sum + Number(line.capacityPoints || 0), 0)
    - recent.reduce((sum, line) => sum + Number(line.capacityPoints || 0), 0);
  const used = recent.reduce((sum, line) => sum + Number(line.capacityPoints || 0), 0);
  return Math.max(0, baseline * capShare - used);
}

// Povrat ulaganja po scenariju: priprema, uhodavanje 50% pa puni rad.
function resolvePaybackTurns({ investment, unitsPerTurn, unitMargin, maintenancePerTurn, demandShare = 1 }) {
  // Nova linija ne moze prodati vise od sopstvenog ucinka, ma koliko optimizam bio visok.
  const share = Math.min(1, Math.max(0, Number(demandShare)));
  const fullGain = Number(unitsPerTurn) * share * Number(unitMargin) - Number(maintenancePerTurn);
  const rampGain = Number(unitsPerTurn) * Math.min(share, 0.5) * Number(unitMargin) - Number(maintenancePerTurn);

  if (fullGain <= 0) return null;

  let cumulative = 0;
  for (let turn = 1; turn <= 40; turn += 1) {
    if (turn <= CAPACITY_RULES.preparationTurns) continue;
    cumulative += turn === CAPACITY_RULES.preparationTurns + 1 ? rampGain : fullGain;
    if (cumulative >= Number(investment)) return turn;
  }

  return null;
}

// Opcija prosirenja: dodatni komadi referentnog proizvoda firme, tri scenarija i konzervativan povrat.
function buildExpansionOption({ category, addUnitsPerTurn, product, unitMargin, optimism = 1, growthRoom, workPoints }) {
  const points = Number(addUnitsPerTurn) * Number(workPoints);
  const investment = resolveInvestmentForPoints(category, points);
  const maintenance = investment * 0.02;
  const expected = resolvePaybackTurns({ investment, unitsPerTurn: addUnitsPerTurn, unitMargin, maintenancePerTurn: maintenance, demandShare: Number(optimism) });
  const conservative = resolvePaybackTurns({ investment, unitsPerTurn: addUnitsPerTurn, unitMargin, maintenancePerTurn: maintenance, demandShare: 0.75 * Number(optimism) });

  return {
    category,
    productId: product?.id ?? null,
    addUnitsPerTurn,
    addPoints: points,
    investment,
    maintenancePerTurn: maintenance,
    expectedPaybackTurns: expected,
    conservativePaybackTurns: conservative,
    fitsGrowthLimit: points <= Number(growthRoom || 0) + 1e-6
  };
}

// Mirovanje posle poteza bez posla, konzervacija posle 4, prodaja samo iz konzervacije.
function resolveLineStateTransition(line, { hasWork, idleTurns, harvesting, inCrisis, isAwaited = false }) {
  if (line.state === 'building' || line.state === 'sold') return line.state;
  if (hasWork) return 'active';
  if (line.state === 'mothballed') return 'mothballed';
  if (isAwaited) return 'idle';
  if (Number(idleTurns) >= CAPACITY_RULES.idleToMothballTurns || (inCrisis && Number(idleTurns) >= 1) || harvesting) return 'mothballed';
  return 'idle';
}

function resolveSalvageValue(line) {
  return Number(line.investmentValue || 0) * CAPACITY_RULES.salvageShare;
}

function resolveMinimumLinePoints(category) {
  return resolveReferenceProduct(category).modulePoints * CAPACITY_RULES.minimumModuleShare;
}

export {
  buildExpansionOption,
  resolveGrowthRoom,
  resolveLineStateTransition,
  resolveMinimumLinePoints,
  resolvePaybackTurns,
  resolveSalvageValue
};
