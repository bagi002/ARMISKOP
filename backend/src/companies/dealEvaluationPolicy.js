import { buildContractCashflow, isFinanceable, resolveFinancingCost } from './contractCashflowPolicy.js';

// Vrednost posla EV (plan 7.2) i rangiranje paketa po P(prihvat) x EV (plan 7.3).
// Avans je siguran novac, a manjak novca do naplate kosta finansiranje (REQ-SW-191).
const RISK_LOSS_SHARE = 0.15;

function evaluatePackage(pkg, context) {
  const p = Math.min(1, Math.max(0, Number(context.paymentProbability ?? 1)));
  const unitCost = Number(context.unitCost || 0);
  let margin = 0;
  let exposure = 0;
  let productionUnits = 0;

  for (const batch of pkg.batches) {
    const value = batch.quantity * batch.unitPrice;
    const advance = Math.min(1, Math.max(0, Number(pkg.advanceShare || 0)));
    const certainty = batch.atSigning ? 1 : advance + (1 - advance) * p;

    // Roba sa stanja doprinosi marzom kao i proizvodnja, ne punom cenom (REQ-SW-197).
    margin += batch.quantity * (batch.unitPrice - unitCost) * certainty;
    if (batch.fromStock) continue;

    productionUnits += batch.quantity;
    exposure += Math.max(0, batch.quantity * unitCost - pkg.advanceShare * value);
  }

  const spanTurns = Math.max(1, Number(pkg.lastDeliveryTurn || context.currentTurn) - Number(context.currentTurn));
  const stockAfter = Math.max(0, Number(context.freeStock || 0) - pkg.batches.filter((b) => b.fromStock).reduce((s, b) => s + b.quantity, 0));
  const displaced = Math.min(productionUnits, Math.max(0, Number(context.forecast || 0) * spanTurns - stockAfter));
  const marketMargin = Math.max(0, Number(context.marketPrice || 0) - unitCost);
  const opportunityFactor = Math.min(1, Math.max(0, Number(context.opportunityFactor ?? 1)));
  const opportunity = displaced * 0.5 * marketMargin * opportunityFactor;
  const risk = (1 - p) * exposure * RISK_LOSS_SHARE;
  const flags = ['newBuyer', 'idleCapacity', 'existingCustomer', 'newCategory'].filter((flag) => context.strategicFlags?.[flag]).length;
  const strategic = Math.min(0.03, 0.01 * flags) * Number(context.strategicWeight ?? 1) * pkg.totalValue;
  // setupCost: samo ako pozivalac eksplicitno trazi (npr. gradnja nove linije).
  // Za postojecu liniju priprema je cekanje u rasporedu — composeOffer salje 0 (REQ-SW-162).
  const setup = productionUnits > 0 ? Number(context.setupCost || 0) : 0;
  const cashflow = buildContractCashflow(pkg, { currentTurn: Number(context.currentTurn), unitCost });
  const financing = resolveFinancingCost(cashflow.deficits, context.ownFree);
  const ev = margin - setup - opportunity - risk - financing + strategic;
  const marginRate = pkg.totalValue > 0 ? ev / pkg.totalValue : 0;
  const financeable = context.ownFree === undefined || isFinanceable(cashflow.peakNeed, context);

  return {
    ev,
    marginRate,
    financeable,
    peakNeed: cashflow.peakNeed,
    acceptable: financeable && marginRate >= Number(context.minContractMargin ?? 0.08),
    parts: { margin, setup, opportunity, risk, financing, strategic, paymentProbability: p }
  };
}

function resolveAcceptanceGroupKey(category, pkg) {
  const advance = pkg.advanceShare >= 0.999 ? 'full' : pkg.advanceShare >= 0.5 ? 'high' : pkg.advanceShare >= 0.3 ? 'mid' : 'low';
  return `${category}|${pkg.key}|${advance}`;
}

// Najvise tri varijante; ako firma ima robu, bar jedna ukljucuje predaju sa stanja.
function rankPackages(packages, maxVariants = 3) {
  const acceptable = packages.filter((pkg) => pkg.evaluation.acceptable);
  const ranked = [...acceptable].sort((left, right) => right.score - left.score || left.key.localeCompare(right.key));
  const chosen = [];
  const add = (pkg) => { if (pkg && !chosen.includes(pkg) && chosen.length < maxVariants) chosen.push(pkg); };
  // Alternativu do zeljenog roka i punu kolicinu ne smije potisnuti veci EV slicnih paketa.
  add(ranked.find((pkg) => pkg.key === 'partial_by_deadline'));
  add(ranked.find((pkg) => pkg.quantity === pkg.requestedQuantity));
  const stockPackage = ranked.find((pkg) => pkg.batches.some((batch) => batch.fromStock));
  if (!chosen.some((pkg) => pkg.batches.some((batch) => batch.fromStock))) add(stockPackage);
  ranked.forEach(add);
  return chosen;
}

export { evaluatePackage, rankPackages, resolveAcceptanceGroupKey };
