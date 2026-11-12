import { all, run } from '../config/database.js';
import { resolveFactoryLevel } from '../../../shared/economy/factoryPolicy.js';

// Ulaganje se knjizi u potez koji je u toku, kao i rashod drzave (REQ-SW-262, REQ-SW-285).
async function recordFactoryInvestment(factoryId, amount, xpBefore, xpAfter) {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) return;
  await run(
    `INSERT INTO simulation_factory_investments (simulation_id, factory_id, turn_number, amount, xp_before, xp_after)
     SELECT f.simulation_id, f.id, COALESCE(sim.turn_number, 0), ?, ?, ?
     FROM simulation_factories f INNER JOIN simulations sim ON sim.id = f.simulation_id
     WHERE f.id = ?;`,
    [value, Number(xpBefore) || 0, Number(xpAfter) || 0, factoryId]
  );
}

// Fabrika sa najvecim ukupnim ulaganjem u zatvorenom potezu, sa nivoom pre prvog i posle poslednjeg ulaganja.
async function findTopFactoryInvestment(simulationId, closedTurnNumber) {
  const rows = await all(
    `SELECT i.id, i.factory_id, i.amount, i.xp_before, i.xp_after, f.name AS factory_name,
       c.id AS city_id, c.name AS city_name, c.state_id, s.name AS state_name
     FROM simulation_factory_investments i
     LEFT JOIN simulation_factories f ON f.id = i.factory_id
     LEFT JOIN simulation_cities c ON c.id = f.city_id
     LEFT JOIN simulation_states s ON s.id = c.state_id
     WHERE i.simulation_id = ? AND i.turn_number = ? ORDER BY i.id ASC;`,
    [simulationId, closedTurnNumber]
  );
  const byFactory = new Map();
  rows.forEach((row) => {
    const entry = byFactory.get(row.factory_id) ?? { row, amount: 0, xpBefore: Number(row.xp_before), xpAfter: 0 };
    entry.amount += Number(row.amount);
    entry.xpAfter = Number(row.xp_after);
    byFactory.set(row.factory_id, entry);
  });
  const top = [...byFactory.values()].sort((a, b) => b.amount - a.amount || a.row.factory_id - b.row.factory_id)[0];
  if (!top) return null;
  return {
    factory: { id: Number(top.row.factory_id), name: top.row.factory_name ?? '' },
    city: { id: Number(top.row.city_id), name: top.row.city_name ?? '' },
    state: { id: Number(top.row.state_id), name: top.row.state_name ?? '' },
    amount: Math.round(top.amount),
    xpPoints: Math.round(top.xpAfter - top.xpBefore),
    levelBefore: resolveFactoryLevel(top.xpBefore),
    levelAfter: resolveFactoryLevel(top.xpAfter)
  };
}

export { findTopFactoryInvestment, recordFactoryInvestment };
