import { all, run } from '../config/database.js';
import { roundCents } from '../../../shared/economy/armyBudgetPolicy.js';

// Priliv koji je svakoj kasi drzave stvarno knjizen u potezu (income), koliko je iz njega odbijeno za doprinos
// konfederaciji (deducted) i koliko tek treba odbiti iz kasnijeg priliva istog poteza (owed) (REQ-SW-739).
async function findPotTurn(stateId, category) {
  const [row] = await all(
    `SELECT t.income, t.deducted, t.owed FROM simulation_state_pot_turn_incomes t
     JOIN simulation_states s ON s.id = t.state_id JOIN simulations sim ON sim.id = s.simulation_id
     WHERE t.state_id = ? AND t.category = ? AND t.turn_number = COALESCE(sim.turn_number, 0);`,
    [stateId, category]
  );
  return { income: Number(row?.income) || 0, deducted: Number(row?.deducted) || 0, owed: Number(row?.owed) || 0 };
}

async function addPotTurn(stateId, category, { income = 0, deducted = 0, owed = 0 }) {
  await run(
    `INSERT INTO simulation_state_pot_turn_incomes (state_id, category, turn_number, income, deducted, owed)
     SELECT s.id, ?, COALESCE(sim.turn_number, 0), ?, ?, ? FROM simulation_states s
     INNER JOIN simulations sim ON sim.id = s.simulation_id WHERE s.id = ?
     ON CONFLICT (state_id, category, turn_number) DO UPDATE SET
       income = income + excluded.income, deducted = deducted + excluded.deducted, owed = owed + excluded.owed;`,
    [category, income, deducted, owed, stateId]
  );
}

// Knjizi priliv kase; vraca koliko se iz njega odmah odbija za doprinos naplacen prije ovog priliva.
async function bookPotIncome(stateId, category, amount) {
  const value = roundCents(amount);
  if (!(value > 0)) return 0;
  const { owed } = await findPotTurn(stateId, category);
  const settle = Math.min(roundCents(owed), value);
  await addPotTurn(stateId, category, { income: value, deducted: settle > 0 ? settle : 0, owed: settle > 0 ? -settle : 0 });
  return settle > 0 ? settle : 0;
}

// Doprinos se skida samo do knjizenog priliva kase u ovom potezu; ostatak se duguje iz kasnijeg priliva.
async function takeFromBookedIncome(stateId, category, part) {
  const value = roundCents(part);
  if (!(value > 0)) return 0;
  const booked = await findPotTurn(stateId, category);
  const take = Math.max(0, Math.min(value, roundCents(booked.income - booked.deducted)));
  await addPotTurn(stateId, category, { deducted: take, owed: roundCents(value - take) });
  return take;
}

export { bookPotIncome, takeFromBookedIncome };
