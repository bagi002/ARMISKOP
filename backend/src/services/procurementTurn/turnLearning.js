import { COOLDOWN_TURNS, judgeExperiment, resolveExperimentMetric } from '../../companies/agent/policyExperimentPolicy.js';
import { resolveShadowDecision, updateOptimism, updateShadowErrors } from '../../companies/agent/estimateLearning.js';
import { LEARNED_MARGIN_CEILING, clampLearnedContractMargin } from '../../companies/agent/commercialPolicy.js';
import { canAdjustParameter, resolveParameterAdjustments } from '../../companies/agent/parameterAdaptationPolicy.js';
import { clampParameterValue, findParameterDefinition, parameterMap } from '../../companies/agentParameterCatalog.js';
import {
  closeExperiment,
  getEstimate,
  insertDecision,
  listEstimates,
  listExperiments,
  setEstimate
} from '../../repositories/simulationCompanyMemoryRepository.js';
import { updateParameter } from '../../repositories/simulationCompanyParameterRepository.js';
import { resolveExperimentMetrics } from '../companies/companyExperimentMetrics.js';
import { buildMarketObservations } from '../companies/companyMarketObservations.js';

// Ucenje agenta (REQ-SW-170): senke za alfa i tezinu rata, presude eksperimenata, kalibracija optimizma
// i korekcija parametara prema ponasanju trzista; nema jezickog ni neuronskog modela.
function periodOrders(context, companyId, productId = null) {
  return context.events
    .filter((event) => event.companyId === companyId && event.turn === context.timeline.turn - 1 && event.eventType === 'order'
      && (productId === null || event.productId === productId))
    .reduce((sum, event) => sum + event.quantity, 0);
}

async function updateAlphaShadows(context, company, alpha) {
  const tracker = (await getEstimate(company.id, 'shadow:alpha')) ?? {};
  let next = tracker;
  for (const product of context.productViews.filter((entry) => entry.companyId === company.id && entry.phase !== 'archived' && entry.freeStock > 0)) {
    const key = `shadowForecast:${product.id}`;
    const shadow = (await getEstimate(company.id, key)) ?? { low: product.forecast, mid: product.forecast, high: product.forecast };
    const observed = periodOrders(context, company.id, product.id);
    next = updateShadowErrors(next, shadow, observed);
    const step = (value, weight) => (1 - weight) * value + weight * observed;
    const bounds = findParameterDefinition('forecastAlpha');
    await setEstimate(company.id, key, { low: step(shadow.low, Math.max(bounds.min, alpha - 0.05)), mid: step(shadow.mid, alpha), high: step(shadow.high, Math.min(bounds.max, alpha + 0.05)) }, context.timeline.turn);
  }
  await setEstimate(company.id, 'shadow:alpha', next, context.timeline.turn);
}

async function updateWarShadow(context, company, weight) {
  const base = context.productViews.filter((entry) => entry.companyId === company.id).reduce((sum, entry) => sum + entry.forecast, 0);
  const war = context.market.signals.war;
  const tracker = (await getEstimate(company.id, 'shadow:war')) ?? {};
  const forecasts = { low: base * (1 + (weight - 0.05) * war), mid: base * (1 + weight * war), high: base * (1 + (weight + 0.05) * war) };
  await setEstimate(company.id, 'shadow:war', updateShadowErrors(tracker, forecasts, periodOrders(context, company.id)), context.timeline.turn);
}

async function applyShadowDecision(context, company, estimateKey, paramKey, step) {
  const direction = resolveShadowDecision(await getEstimate(company.id, estimateKey));
  const parameters = parameterMap(context.parametersByCompany.get(company.id));
  if (direction !== 0) {
    await updateParameter(company.id, paramKey, { value: parameters[paramKey] + direction * step, source: 'learning', reason: 'Manja greska prognoze na zavrsenim periodima', turn: context.timeline.turn });
  }
  await setEstimate(company.id, estimateKey, {}, context.timeline.turn);
}

async function judgeExperiments(context, company) {
  const running = (await listExperiments(company.id)).filter((experiment) => experiment.status === 'running' && experiment.endTurn <= context.timeline.turn);
  if (running.length === 0) return;
  const metrics = await resolveExperimentMetrics(context, company);

  for (const experiment of running) {
    const { verdict, improvement } = judgeExperiment({
      experiment, metricAfter: resolveExperimentMetric(experiment.paramKey, metrics), scoreAfter: metrics.goalScore,
      onTimeRate: metrics.onTimeRate, disturbed: metrics.gmInterventions
    });
    if (verdict !== 'kept') {
      await updateParameter(company.id, experiment.paramKey, {
        value: experiment.oldValue, source: 'experiment', reason: verdict === 'unreliable' ? 'Nepouzdan eksperiment (GM intervencija)' : 'Eksperiment nije doneo poboljsanje',
        turn: context.timeline.turn, cooldownUntil: verdict === 'reverted' ? context.timeline.turn + COOLDOWN_TURNS : undefined
      });
    }
    await closeExperiment(experiment.id, verdict, improvement);
    await insertDecision({ simulationId: context.simulationId, companyId: company.id, turn: context.timeline.turn, source: 'code', actionType: 'EXPERIMENT_VERDICT',
      payload: { paramKey: experiment.paramKey, oldValue: experiment.oldValue, newValue: experiment.newValue, verdict, improvement }, reason: `Presuda eksperimenta: ${verdict}`, status: 'applied' });
  }
}

// Kalibracija optimizma: ostvarena prodaja prema ocekivanoj posle horizonta ulaganja.
async function calibrateExpectations(context, company) {
  for (const entry of await listEstimates(company.id, 'expect:')) {
    const expectation = entry.value;
    if (!expectation || expectation.done || context.timeline.turn < expectation.horizonTurn) continue;
    const realized = context.events.filter((event) => event.companyId === company.id && event.eventType === 'order' && event.turn >= expectation.startTurn
      && (expectation.productId ? event.productId === expectation.productId : event.category === expectation.category))
      .reduce((sum, event) => sum + event.quantity, 0) / Math.max(1, context.timeline.turn - expectation.startTurn);
    const ratio = expectation.expectedUnitsPerTurn > 0 ? realized / expectation.expectedUnitsPerTurn : 1;
    const parameters = parameterMap(context.parametersByCompany.get(company.id));
    await updateParameter(company.id, 'optimismCorrection', { value: updateOptimism(parameters.optimismCorrection, Math.min(1.5, ratio)), source: 'learning', reason: `Ostvareno ${Math.round(ratio * 100)}% ocekivanog`, turn: context.timeline.turn });
    await setEstimate(company.id, entry.key, { ...expectation, done: true, ratio }, context.timeline.turn);
  }
}

// Svaki potez: jedan korak parametra po pravilu posmatranja trzista (bez parametara u eksperimentu, pauzi ili smirivanju).
async function adaptParameters(context, company) {
  const turn = context.timeline.turn;
  const rows = context.parametersByCompany.get(company.id) ?? [];
  const parameters = parameterMap(rows);
  const running = new Set((await listExperiments(company.id)).filter((experiment) => experiment.status === 'running').map((experiment) => experiment.paramKey));
  const observations = await buildMarketObservations(context, company);

  // Meki plafon: odmah snimi vrijednost iznad plafona (bez settle), da compose ne ceka poteze (REQ-SW-692).
  const marginRow = rows.find((entry) => entry.key === 'minContractMargin');
  if (marginRow && marginRow.source !== 'gm' && Number(parameters.minContractMargin) > LEARNED_MARGIN_CEILING && !running.has('minContractMargin')) {
    const updated = await updateParameter(company.id, 'minContractMargin', {
      value: LEARNED_MARGIN_CEILING, source: 'learning',
      reason: `min marza iznad mekog plafona ucenja (${Math.round(LEARNED_MARGIN_CEILING * 100)}%)`, turn
    });
    await insertDecision({
      simulationId: context.simulationId, companyId: company.id, turn, source: 'code', actionType: 'PARAMETER_ADAPTATION',
      payload: { paramKey: 'minContractMargin', oldValue: parameters.minContractMargin, newValue: updated.value },
      reason: `Min marza ugovora: min marza iznad mekog plafona ucenja (${Math.round(LEARNED_MARGIN_CEILING * 100)}%)`, status: 'applied'
    });
    parameters.minContractMargin = updated.value;
    marginRow.value = updated.value;
  }

  for (const adjustment of resolveParameterAdjustments(observations, parameters)) {
    const row = rows.find((entry) => entry.key === adjustment.key);
    const definition = findParameterDefinition(adjustment.key);
    if (!definition || !canAdjustParameter(row, turn, running)) continue;
    let value = clampParameterValue(adjustment.key, parameters[adjustment.key] + adjustment.direction * definition.step);
    if (adjustment.key === 'minContractMargin') value = clampLearnedContractMargin(value);
    if (value === Number(parameters[adjustment.key])) continue;
    const updated = await updateParameter(company.id, adjustment.key, { value, source: 'learning', reason: adjustment.reason, turn });
    await insertDecision({ simulationId: context.simulationId, companyId: company.id, turn, source: 'code', actionType: 'PARAMETER_ADAPTATION',
      payload: { paramKey: adjustment.key, oldValue: parameters[adjustment.key], newValue: updated.value }, reason: `${definition.label}: ${adjustment.reason}`, status: 'applied' });
  }
}

async function processLearning(context) {
  for (const company of context.companies) {
    const parameters = parameterMap(context.parametersByCompany.get(company.id));
    if (!context.policy.learningEnabled) {
      await judgeExperiments(context, company);
      continue;
    }
    await adaptParameters(context, company);
    await updateAlphaShadows(context, company, parameters.forecastAlpha);
    await updateWarShadow(context, company, parameters.signalWarWeight);
    await calibrateExpectations(context, company);
    await judgeExperiments(context, company);
    if (context.timeline.isAnnualReview) {
      await applyShadowDecision(context, company, 'shadow:alpha', 'forecastAlpha', 0.05);
      await applyShadowDecision(context, company, 'shadow:war', 'signalWarWeight', 0.05);
    }
  }
}

export { processLearning };
