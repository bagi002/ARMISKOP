import { allocateLargestRemainder } from '../../../../shared/economy/largestRemainder.js';
import {
  BUDGET_KEYS,
  DEFAULT_BUDGET_SHARES,
  splitIncomeByShares
} from '../../../../shared/economy/stateBudgetPolicy.js';

const LEGACY_KEY = 'other';

function redistributeShares(rows) {
  const current = Object.fromEntries(rows.map((row) => [row.category, Number(row.percent) || 0]));
  const weights = BUDGET_KEYS.map((key) => current[key] ?? 0);
  if (weights.every((weight) => weight <= 0)) return { ...DEFAULT_BUDGET_SHARES };
  const scaled = allocateLargestRemainder(100, weights);
  return Object.fromEntries(BUDGET_KEYS.map((key, index) => [key, scaled[index]]));
}

// Ukinut budzet "Ostalo": njegovo stanje i procenat dele se na preostale budzete srazmerno njihovim procentima.
async function migrateLegacyOtherBudget(run, all) {
  const states = await all(
    `SELECT state_id FROM simulation_state_budget_pots WHERE category = ?
     UNION SELECT state_id FROM simulation_state_budget_shares WHERE category = ?;`,
    [LEGACY_KEY, LEGACY_KEY]
  );
  for (const { state_id: stateId } of states) {
    const shareRows = await all('SELECT category, percent FROM simulation_state_budget_shares WHERE state_id = ?;', [stateId]);
    const shares = redistributeShares(shareRows);
    const [legacy] = await all('SELECT balance FROM simulation_state_budget_pots WHERE state_id = ? AND category = ?;', [stateId, LEGACY_KEY]);
    const parts = splitIncomeByShares(Number(legacy?.balance) || 0, shares);
    for (const key of BUDGET_KEYS) {
      await run('UPDATE simulation_state_budget_pots SET balance = balance + ? WHERE state_id = ? AND category = ?;', [parts[key], stateId, key]);
      if (shareRows.length) {
        await run(
          `INSERT INTO simulation_state_budget_shares (state_id, category, percent) VALUES (?, ?, ?)
           ON CONFLICT (state_id, category) DO UPDATE SET percent = excluded.percent;`,
          [stateId, key, shares[key]]
        );
      }
    }
    await run('DELETE FROM simulation_state_budget_pots WHERE state_id = ? AND category = ?;', [stateId, LEGACY_KEY]);
    await run('DELETE FROM simulation_state_budget_shares WHERE state_id = ? AND category = ?;', [stateId, LEGACY_KEY]);
  }
}

export { migrateLegacyOtherBudget };
