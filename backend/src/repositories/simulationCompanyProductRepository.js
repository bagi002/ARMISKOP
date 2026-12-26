import { all, run } from '../config/database.js';

// Proizvodi kompanija (REQ-SW-157) i kompetencije po kategoriji.
function toNumberOrNull(value) {
  return value === null || value === undefined ? null : Number(value);
}

function normalizeProductRow(row) {
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    companyId: Number(row.company_id),
    family: row.family,
    versionIndex: Number(row.version_index),
    variant: row.variant,
    name: row.name,
    category: row.category,
    attack: Number(row.attack),
    defense: Number(row.defense),
    health: Number(row.health),
    level: Number(row.level),
    position: row.position,
    mix: row.mix,
    role: row.role ?? null,
    modelYear: toNumberOrNull(row.model_year),
    processLevel: Number(row.process_level ?? 0),
    clearanceTurn: toNumberOrNull(row.clearance_turn),
    phase: row.phase,
    productionStatus: row.production_status,
    salesStatus: row.sales_status,
    marketAdjustment: Number(row.market_adjustment),
    targetAdjustment: Number(row.target_adjustment),
    adjustmentReason: row.adjustment_reason,
    forecast: Number(row.forecast),
    forecastTrend: Number(row.forecast_trend),
    annualPlan: Number(row.annual_plan),
    cumulativeUnits: Number(row.cumulative_units),
    trialUnits: Number(row.trial_units),
    trialSold: Number(row.trial_sold),
    turnsAvailableNoSale: Number(row.turns_available_no_sale),
    soldOutTurns: Number(row.sold_out_turns),
    launchStrategy: row.launch_strategy,
    launchedTurn: Number(row.launched_turn),
    withdrawnTurn: toNumberOrNull(row.withdrawn_turn),
    predecessorId: toNumberOrNull(row.predecessor_id),
    isManual: Number(row.is_manual) === 1
  };
}

async function listProducts(simulationId, companyId = null) {
  const rows = companyId
    ? await all('SELECT * FROM simulation_company_products WHERE simulation_id = ? AND company_id = ? ORDER BY id ASC;', [simulationId, companyId])
    : await all('SELECT * FROM simulation_company_products WHERE simulation_id = ? ORDER BY id ASC;', [simulationId]);
  return rows.map(normalizeProductRow);
}

async function findProduct(simulationId, productId) {
  const [row] = await all('SELECT * FROM simulation_company_products WHERE simulation_id = ? AND id = ?;', [simulationId, productId]);
  return row ? normalizeProductRow(row) : null;
}

async function insertProduct(product) {
  const result = await run(
    `INSERT INTO simulation_company_products (simulation_id, company_id, family, version_index, variant, name, category,
       attack, defense, health, level, position, mix, phase, production_status, sales_status, forecast, annual_plan,
       trial_units, launch_strategy, launched_turn, predecessor_id, is_manual, role, model_year, process_level)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?);`,
    [product.simulationId, product.companyId, product.family, product.versionIndex ?? 0, product.variant ?? 'base', product.name,
      product.category, product.attack, product.defense, product.health, product.level, product.position ?? 'standard',
      product.mix ?? 'balanced', product.phase ?? 'trial', product.productionStatus ?? 'trial', product.salesStatus ?? 'regular',
      product.forecast ?? 0, product.annualPlan ?? 0, product.trialUnits ?? 0, product.launchStrategy ?? 'neutral',
      product.launchedTurn ?? 0, product.predecessorId ?? null, product.isManual ? 1 : 0, product.role ?? null, product.modelYear ?? null, product.processLevel ?? 0]
  );
  return Number(result.lastID);
}

const PRODUCT_FIELDS = {
  phase: 'phase', productionStatus: 'production_status', salesStatus: 'sales_status', marketAdjustment: 'market_adjustment',
  targetAdjustment: 'target_adjustment', adjustmentReason: 'adjustment_reason', forecast: 'forecast', forecastTrend: 'forecast_trend',
  annualPlan: 'annual_plan', cumulativeUnits: 'cumulative_units', trialSold: 'trial_sold', turnsAvailableNoSale: 'turns_available_no_sale',
  soldOutTurns: 'sold_out_turns', launchStrategy: 'launch_strategy', name: 'name', withdrawnTurn: 'withdrawn_turn', launchedTurn: 'launched_turn',
  clearanceTurn: 'clearance_turn', processLevel: 'process_level'
};

async function updateProduct(productId, fields) {
  const entries = Object.entries(fields).filter(([key]) => PRODUCT_FIELDS[key]);
  if (entries.length === 0) return;
  await run(
    `UPDATE simulation_company_products SET ${entries.map(([key]) => `${PRODUCT_FIELDS[key]} = ?`).join(', ')} WHERE id = ?;`,
    [...entries.map(([, value]) => value), productId]
  );
}

function normalizeCompetencyRow(row) {
  let gains = [];
  try {
    gains = JSON.parse(row.gains_json || '[]');
  } catch (_error) {
    gains = [];
  }
  return {
    companyId: Number(row.company_id), category: row.category, techLevel: Number(row.tech_level),
    peakLevel: Number(row.peak_level), lastActiveTurn: Number(row.last_active_turn), gains
  };
}

async function listCompetencies(companyIds) {
  if (companyIds.length === 0) return [];
  const rows = await all(
    `SELECT * FROM simulation_company_competencies WHERE company_id IN (${companyIds.map(() => '?').join(',')}) ORDER BY company_id, category;`,
    companyIds
  );
  return rows.map(normalizeCompetencyRow);
}

async function upsertCompetency(companyId, competency) {
  await run(
    `INSERT INTO simulation_company_competencies (company_id, category, tech_level, peak_level, last_active_turn, gains_json)
     VALUES (?, ?, ?, ?, ?, ?)
     ON CONFLICT(company_id, category) DO UPDATE SET tech_level = excluded.tech_level, peak_level = excluded.peak_level,
       last_active_turn = excluded.last_active_turn, gains_json = excluded.gains_json;`,
    [companyId, competency.category, competency.techLevel, competency.peakLevel ?? competency.techLevel,
      competency.lastActiveTurn ?? 0, JSON.stringify(competency.gains ?? [])]
  );
}

export { findProduct, insertProduct, listCompetencies, listProducts, updateProduct, upsertCompetency };
