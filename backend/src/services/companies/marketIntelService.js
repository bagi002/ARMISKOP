import { all } from '../../config/database.js';
import { loadStateTurnIncomes } from '../../repositories/simulationStateIncomeRepository.js';
import { resolveUnPolicyForMemberState } from '../../repositories/simulationUnPolicyReadRepository.js';
import { budgetPotsColumn, parseBudgetPots } from '../../models/stateBudgetPotsModel.js';
import { bonusFactor } from '../../../../shared/government/index.js';
import { bonusesOf, loadSimulationGovernmentBonuses } from '../../repositories/simulationGovernmentBonusRepository.js';
import { loadReputationMap, reputationOf } from '../../repositories/diplomacy/reputationRepository.js';

// Javni podaci o kupcima i signali trzista (REQ-SW-168): samo citanje, bez uticaja na rat ili UN.
async function loadTimeline(simulationId) {
  const [row] = await all('SELECT id, turn_number, current_year, current_month, start_year FROM simulations WHERE id = ?;', [simulationId]);
  if (!row) throw new Error('Simulacija nije pronađena.');
  const year = Number(row.current_year ?? row.start_year);
  const startYear = Number(row.start_year ?? year);
  const month = Number(row.current_month ?? 1) || 1;
  return { turn: Number(row.turn_number ?? 0), year, startYear, month, date: { year, month }, isAnnualReview: month <= 3 };
}

async function loadActiveWarStateIds(simulationId) {
  const rows = await all(
    `SELECT DISTINCT wp.state_id FROM simulation_war_participants wp
     INNER JOIN simulation_wars w ON w.id = wp.war_id
     WHERE wp.simulation_id = ? AND wp.status = 'active' AND w.status = 'active' AND wp.state_id IS NOT NULL;`,
    [simulationId]
  );
  return new Set(rows.map((row) => Number(row.state_id)));
}

async function loadObligationsByState(simulationId) {
  const rows = await all(
    "SELECT to_state_id, SUM(remaining_amount) AS total FROM simulation_un_imf_loans WHERE simulation_id = ? AND status = 'active' GROUP BY to_state_id;",
    [simulationId]
  );
  return new Map(rows.map((row) => [Number(row.to_state_id), Number(row.total || 0)]));
}

// Kupci: drzave i UN entitet (placa iz UN trezora, REQ-SW-206) sa budzetom, prihodom, ratom, UN ogranicenjima i obavezama.
async function loadBuyerStates(simulationId) {
  const stateRows = await all(
    `SELECT id, name, starting_budget, is_confederation, is_un_entity, ${budgetPotsColumn('simulation_states.id')}
     FROM simulation_states WHERE simulation_id = ? AND absorbed_into_state_id IS NULL ORDER BY id;`,
    [simulationId]
  );
  const { incomes } = await loadStateTurnIncomes(simulationId);
  const atWar = await loadActiveWarStateIds(simulationId);
  const obligations = await loadObligationsByState(simulationId);
  const governmentBonuses = await loadSimulationGovernmentBonuses(simulationId);
  const reputations = await loadReputationMap(simulationId);
  const buyers = [];

  for (const row of stateRows) {
    const policy = await resolveUnPolicyForMemberState(simulationId, Number(row.id));
    buyers.push({
      id: Number(row.id),
      name: row.name,
      budget: Number(row.starting_budget || 0),
      militaryBudget: parseBudgetPots(row.budget_pots)?.military ?? null,
      income: Number(incomes.get(Number(row.id))?.grossIncome || 0),
      isConfederation: Number(row.is_confederation) === 1,
      isUnEntity: Number(row.is_un_entity) === 1,
      atWar: atWar.has(Number(row.id)),
      marketBan: Boolean(policy.marketPurchaseBan),
      blockedCategories: [...(policy.blockedCategories ?? [])],
      obligations: obligations.get(Number(row.id)) ?? 0,
      reputation: reputationOf(reputations, row.id),
      // Pregovarac nabavke u vladi kupca (REQ-SW-308) snizava cenu novih ugovora.
      governmentPriceFactor: bonusFactor(bonusesOf(governmentBonuses, row.id), 'procurementPrice')
    });
  }

  return buyers;
}

// Ukupan prihod nekonfederalnih drzava po potezu - osnova velicine industrije.
// UN entitet (trezor UN vojski) kupuje ugovorom, ali ne cini trziste: nema prihod ni proaktivne ponude.
function isMarketBuyer(buyer) {
  return !buyer.isConfederation && !buyer.isUnEntity;
}

function resolveTotalIncome(buyers) {
  return buyers.filter(isMarketBuyer).reduce((sum, buyer) => sum + Math.max(0, buyer.income), 0);
}

async function loadIncomeTrend(simulationId, turn) {
  const rows = await all(
    'SELECT turn_number, SUM(COALESCE(income, 0)) AS total FROM simulation_state_turn_stats WHERE simulation_id = ? AND turn_number >= ? GROUP BY turn_number;',
    [simulationId, turn - 5]
  );
  const byTurn = new Map(rows.map((row) => [Number(row.turn_number), Number(row.total || 0)]));
  const recent = byTurn.get(turn - 1) ?? byTurn.get(turn) ?? 0;
  const older = byTurn.get(turn - 5) ?? byTurn.get(turn - 4) ?? 0;
  return older > 0 ? Math.max(-1, Math.min(1, recent / older - 1)) : 0;
}

// Signali: udeo drzava u ratu, rast prihoda i zatvoren deo trzista po kategoriji (UN).
function buildMarketSignals(buyers, incomeTrend, categories) {
  const active = buyers.filter(isMarketBuyer);
  const totalIncome = Math.max(1, active.reduce((sum, buyer) => sum + Math.max(0, buyer.income), 0));
  const war = active.length > 0 ? active.filter((buyer) => buyer.atWar).length / active.length : 0;
  const closedShare = Object.fromEntries(categories.map((category) => [category,
    active.filter((buyer) => buyer.marketBan || buyer.blockedCategories.includes(category))
      .reduce((sum, buyer) => sum + Math.max(0, buyer.income), 0) / totalIncome]));
  return { war: Number(war.toFixed(4)), budget: Number(incomeTrend.toFixed(4)), closedShare };
}

export { buildMarketSignals, isMarketBuyer, loadBuyerStates, loadIncomeTrend, loadTimeline, resolveTotalIncome };
