import { all, run } from '../../config/database.js';

// Obećano i ostvareno po ministru (REQ-SW-1527); red nastaje kad se zatvori ciklus budžeta.
const OUTCOMES_PER_MINISTER = 8;

async function insertOfferOutcome({ simulationId, stateId, budgetKey, engineerId, turnNumber, promised, achieved }) {
  await run(
    `INSERT INTO simulation_offer_outcomes (simulation_id, state_id, budget_key, engineer_id, turn_number, promised, achieved)
     VALUES (?, ?, ?, ?, ?, ?, ?);`,
    [simulationId, stateId, budgetKey, engineerId, turnNumber, promised, achieved]
  );
  await run(
    `DELETE FROM simulation_offer_outcomes WHERE state_id = ? AND budget_key = ? AND id NOT IN (
       SELECT id FROM simulation_offer_outcomes WHERE state_id = ? AND budget_key = ? ORDER BY id DESC LIMIT ?);`,
    [stateId, budgetKey, stateId, budgetKey, OUTCOMES_PER_MINISTER]
  );
}

// Map(kasa -> [{ promised, achieved, turnNumber }]) za ministre koji su i dalje na funkciji.
async function loadOfferOutcomes(stateId, ministers) {
  const rows = await all('SELECT * FROM simulation_offer_outcomes WHERE state_id = ? ORDER BY id;', [stateId]);
  const outcomes = new Map();
  rows.filter((row) => Number(row.engineer_id) === Number(ministers[row.budget_key] ?? 0)).forEach((row) => {
    const list = outcomes.get(row.budget_key) ?? [];
    list.push({ promised: Number(row.promised), achieved: Number(row.achieved), turnNumber: Number(row.turn_number) });
    outcomes.set(row.budget_key, list);
  });
  return outcomes;
}

export { insertOfferOutcome, loadOfferOutcomes };
