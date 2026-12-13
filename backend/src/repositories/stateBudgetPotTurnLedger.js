import { all, run } from '../config/database.js';
import { STATE_BUDGET } from '../../../shared/economy/index.js';

// Osnova doprinosa konfederaciji (REQ-SW-739): priliv koji je kasi Spoljne obaveze u potezu stvarno knjizen (income) i
// koliko je iz njega vec placeno konfederaciji (deducted). Red tabele simulation_state_pot_turn_incomes (state, kasa, potez).
async function findForeignContributionBase(stateId) {
  const [row] = await all(
    `SELECT t.income, t.deducted FROM simulation_state_pot_turn_incomes t
     JOIN simulation_states s ON s.id = t.state_id JOIN simulations sim ON sim.id = s.simulation_id
     WHERE t.state_id = ? AND t.category = ? AND t.turn_number = COALESCE(sim.turn_number, 0);`,
    [stateId, STATE_BUDGET.FOREIGN]
  );
  return { income: Number(row?.income) || 0, deducted: Number(row?.deducted) || 0 };
}

async function addForeignContributionBase(stateId, { income = 0, deducted = 0 }) {
  await run(
    `INSERT INTO simulation_state_pot_turn_incomes (state_id, category, turn_number, income, deducted, owed)
     SELECT s.id, ?, COALESCE(sim.turn_number, 0), ?, ?, 0 FROM simulation_states s
     INNER JOIN simulations sim ON sim.id = s.simulation_id WHERE s.id = ?
     ON CONFLICT (state_id, category, turn_number) DO UPDATE SET
       income = income + excluded.income, deducted = deducted + excluded.deducted;`,
    [STATE_BUDGET.FOREIGN, income, deducted, stateId]
  );
}

export { addForeignContributionBase, findForeignContributionBase };
