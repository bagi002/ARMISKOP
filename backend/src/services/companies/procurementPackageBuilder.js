import { resolveAcceptance } from '../../companies/agent/estimateLearning.js';
import { listAdvanceFloors } from '../../companies/contractCashflowPolicy.js';
import { composeContractPackages } from '../../companies/contractOfferComposer.js';
import { formatTurnDistance } from '../../companies/counterOfferPolicy.js';
import { resolveAcceptanceGroupKey } from '../../companies/dealEvaluationPolicy.js';

// Paketi ponude uz najmanji avans uz koji firma moze finansirati proizvodnju (REQ-SW-191).
const SHARE_TOLERANCE = 0.005;

function describePackage(pkg, currentTurn) {
  const stock = pkg.batches.filter((batch) => batch.fromStock).reduce((sum, batch) => sum + batch.quantity, 0);
  const production = pkg.quantity - stock;
  const parts = [];
  if (stock > 0) parts.push(`${stock} sa stanja`);
  if (production > 0) parts.push(`${production} u ${pkg.batches.filter((batch) => !batch.fromStock).length} serije`);
  const advance = pkg.advanceShare >= 0.999 ? 'placanje unaprijed' : `avans ${Math.round(pkg.advanceShare * 100)}%`;
  const change = pkg.quantity < pkg.requestedQuantity ? `Nudimo ${pkg.quantity} od trazenih ${pkg.requestedQuantity}. ` : '';
  const later = pkg.requestedDeliveryTurn != null && pkg.lastDeliveryTurn > pkg.requestedDeliveryTurn
    ? `Zavrsna isporuka ${formatTurnDistance(pkg.lastDeliveryTurn, currentTurn)}, umjesto ${formatTurnDistance(pkg.requestedDeliveryTurn, currentTurn)}. ` : '';
  const liquidity = pkg.liquidityAdvance ? ' Avans je podignut da bi firma mogla finansirati proizvodnju.' : '';
  return `${change}${later}${parts.join(', ')}; ${advance}.${liquidity}`;
}

// build(discount, { desired, fixedAdvance }): za svaki tip paketa prvi avans (korak 5 pp) uz koji je izvodljiv.
function createPackageBuilder({ baseInput, evaluate, estimates, category, currentTurn }) {
  const score = (pkg, evaluation) => {
    const acceptance = resolveAcceptance(estimates?.get(`accept:${resolveAcceptanceGroupKey(category, pkg)}`));
    const scored = { ...pkg, evaluation, acceptance: acceptance.probability, score: acceptance.probability * evaluation.ev };
    return { ...scored, autoReason: describePackage(scored, currentTurn) };
  };

  return (discount, { desired = baseInput.desired, fixedAdvance = false } = {}) => {
    const chosen = new Map();
    const order = [];
    for (const floor of fixedAdvance ? [0] : listAdvanceFloors()) {
      const composed = composeContractPackages({ ...baseInput, desired, negotiatedDiscount: discount, advanceFloor: floor });
      for (const pkg of composed) {
        if (!order.includes(pkg.key)) order.push(pkg.key);
        if (chosen.has(pkg.key)) continue;
        const evaluation = evaluate(pkg);
        if (evaluation.financeable) chosen.set(pkg.key, score({ ...pkg, liquidityAdvance: floor > 0 && pkg.advanceShare - SHARE_TOLERANCE > Number(desired?.advanceShare ?? baseInput.preferredAdvance) }, evaluation));
      }
      if (composed.every((pkg) => chosen.has(pkg.key))) break;
    }
    return order.filter((key) => chosen.has(key)).map((key) => chosen.get(key));
  };
}

// Najmanji avans uz koji postoji izvodljiv paket sa minimalnom marzom; null ako ga nema ni uz 100%.
function resolveMinimumAdvance(build, discount, { minAdvance = 0, desired = {} } = {}) {
  for (const advance of listAdvanceFloors().filter((value) => value + SHARE_TOLERANCE >= minAdvance)) {
    const packages = build(discount, { desired: { ...desired, advanceShare: advance }, fixedAdvance: true });
    if (packages.some((pkg) => pkg.evaluation.acceptable && Math.abs(pkg.advanceShare - advance) <= SHARE_TOLERANCE)) return advance;
  }
  return null;
}

export { createPackageBuilder, describePackage, resolveMinimumAdvance };
