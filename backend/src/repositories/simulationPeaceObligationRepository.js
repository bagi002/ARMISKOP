import { all, run } from '../config/database.js';
import { resolveTributeAmount } from '../../../shared/peace/peaceClauseCatalog.js';
import { STATE_EXPENSE } from '../../../shared/economy/stateExpensePolicy.js';
import { recordStateExpense } from './simulationStateExpenseRepository.js';
import { parseJson } from '../models/simulationMapModel.js';
import { conflictError } from '../services/warErrors.js';
import { STATE_INCOME } from '../../../shared/economy/stateIncomePolicy.js';
import { recordStateIncome } from './simulationStateIncomeLedgerRepository.js';
import { scaleByBonus } from '../../../shared/government/index.js';
import { bonusesOf, loadSimulationGovernmentBonuses } from './simulationGovernmentBonusRepository.js';

async function findCurrentTurnNumber(simulationId) {
  const [row] = await all('SELECT turn_number FROM simulations WHERE id = ?;', [simulationId]);
  return Number(row?.turn_number ?? 0);
}

async function listActiveObligations(simulationId, type, turnNumber = null) {
  const turn = turnNumber ?? (await findCurrentTurnNumber(simulationId));
  return all(
    `
      SELECT o.*, a.name AS agreement_name
      FROM simulation_peace_obligations o
      INNER JOIN simulation_war_peace_agreements a ON a.id = o.agreement_id
      WHERE o.simulation_id = ? AND o.obligation_type = ?
        AND o.starts_turn_number <= ? AND o.until_turn_number > ?
      ORDER BY o.id ASC;
    `,
    [simulationId, type, turn, turn]
  );
}

function formatUntil(row) {
  return `${String(row.until_month).padStart(2, '0')}/${row.until_year}`;
}

// Pakt o nenapadanju: nijedna drzava iz prve grupe ne sme biti protivnik drzave iz druge.
async function ensureNoNonAggressionConflict(simulationId, firstStateIds, secondStateIds, actionLabel) {
  const first = new Set(firstStateIds.filter(Boolean).map(Number));
  const second = new Set(secondStateIds.filter(Boolean).map(Number));
  if (first.size === 0 || second.size === 0) return;
  const rows = await listActiveObligations(simulationId, 'non_aggression');
  const pact = rows.find((row) => {
    const a = Number(row.first_state_id);
    const b = Number(row.second_state_id);
    return (first.has(a) && second.has(b)) || (first.has(b) && second.has(a));
  });
  if (pact) {
    throw conflictError(
      `${actionLabel} nije dozvoljeno: ${pact.first_state_name_snapshot} i ${pact.second_state_name_snapshot} ` +
        `imaju pakt o nenapadanju iz sporazuma "${pact.agreement_name}" (do ${formatUntil(pact)}).`,
      'non_aggression_pact_active'
    );
  }
}

async function loadCategoryQuantity(simulationId, stateId, category) {
  const [row] = await all(
    `SELECT COALESCE(SUM(aws.quantity), 0) AS quantity
     FROM simulation_army_weapon_stacks aws
     INNER JOIN simulation_armies sa ON sa.id = aws.army_id
     WHERE aws.simulation_id = ? AND sa.state_id = ? AND aws.category = ?;`,
    [simulationId, stateId, category]
  );
  return Number(row?.quantity ?? 0);
}

// Najstrozije aktivno ogranicenje naoruzanja za drzavu i kategoriju (ili null).
async function resolvePeaceArmsLimit(simulationId, stateId, category) {
  const rows = (await listActiveObligations(simulationId, 'arms_limitation'))
    .filter((row) => Number(row.first_state_id) === Number(stateId) && row.weapon_category === category);
  if (rows.length === 0) return null;
  const strictest = rows.reduce((best, row) => (Number(row.max_quantity) < Number(best.max_quantity) ? row : best));
  return {
    maxQuantity: Number(strictest.max_quantity),
    currentQuantity: await loadCategoryQuantity(simulationId, stateId, category),
    agreementName: strictest.agreement_name,
    until: formatUntil(strictest)
  };
}

async function ensurePeaceArmsLimitAllowsPurchase(simulationId, stateId, category, quantity) {
  const limit = await resolvePeaceArmsLimit(simulationId, stateId, category);
  if (!limit || limit.currentQuantity + Number(quantity) <= limit.maxQuantity) return;
  const remaining = Math.max(0, limit.maxQuantity - limit.currentQuantity);
  throw new Error(
    `Mirovni sporazum "${limit.agreementName}" ogranicava ovu kategoriju na ${limit.maxQuantity} komada ` +
      `(sada ${limit.currentQuantity}, moze se kupiti jos ${remaining}) do ${limit.until}.`
  );
}

async function listActiveDemilitarizedZones(simulationId) {
  const rows = await listActiveObligations(simulationId, 'demilitarized_zone');
  return rows.map((row) => ({
    id: Number(row.id),
    agreementName: row.agreement_name,
    untilYear: Number(row.until_year),
    untilMonth: Number(row.until_month),
    cells: parseJson(row.map_cells, [])
  }));
}

// Danak: tokom trajanja obaveze duznik svaki potez placa procenat svog bruto prihoda poteza;
// Mirotvorac u vladi duznika umanjuje iznos (REQ-SW-308).
async function applyPeaceTributes(simulationId, incomesByState) {
  const rows = await listActiveObligations(simulationId, 'income_tribute');
  const governmentBonuses = rows.length > 0 ? await loadSimulationGovernmentBonuses(simulationId) : new Map();
  for (const row of rows) {
    const income = incomesByState?.get(Number(row.first_state_id))?.grossIncome ?? 0;
    const amount = scaleByBonus(resolveTributeAmount(income, row.percent), bonusesOf(governmentBonuses, row.first_state_id), 'peacePayments');
    if (amount <= 0) continue;
    await run('UPDATE simulation_states SET starting_budget = starting_budget - ? WHERE id = ?;', [amount, row.first_state_id]);
    await run('UPDATE simulation_states SET starting_budget = starting_budget + ? WHERE id = ?;', [amount, row.second_state_id]);
    await run('UPDATE simulation_peace_obligations SET paid_amount = paid_amount + ? WHERE id = ?;', [amount, row.id]);
    await recordStateExpense(row.first_state_id, STATE_EXPENSE.PEACE_TRIBUTE, amount);
    await recordStateIncome(row.second_state_id, STATE_INCOME.PEACE_TRIBUTE, amount);
  }
}

export {
  applyPeaceTributes,
  ensureNoNonAggressionConflict,
  ensurePeaceArmsLimitAllowsPurchase,
  listActiveDemilitarizedZones,
  listActiveObligations,
  resolvePeaceArmsLimit
};
