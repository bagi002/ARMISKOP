import { all } from '../config/database.js';

// Posljednja odigrana runda svake bitke (ratni hub, REQ-SW-610): broj runde i pomak fronta u njoj.
async function listLatestBattleRounds(battleIds) {
  if (!battleIds.length) return new Map();
  const rows = await all(
    `SELECT r.battle_id, r.round_number, r.front_shift, r.front_position_after FROM simulation_battle_rounds r
      WHERE r.battle_id IN (${battleIds.map(() => '?').join(', ')})
        AND r.round_number = (SELECT MAX(x.round_number) FROM simulation_battle_rounds x WHERE x.battle_id = r.battle_id);`,
    battleIds
  );
  return new Map(rows.map((row) => [Number(row.battle_id), {
    roundNumber: Number(row.round_number), frontShift: Number(row.front_shift), frontPositionAfter: Number(row.front_position_after)
  }]));
}

export { listLatestBattleRounds };
