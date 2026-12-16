import { all } from '../config/database.js';

// Posljednja odigrana runda svake bitke (ratni hub, REQ-SW-610): samo broj runde (pomeraj fronta se ne izlaze: bitka ne pomera front, REQ-SW-840).
async function listLatestBattleRounds(battleIds) {
  if (!battleIds.length) return new Map();
  const rows = await all(
    `SELECT r.battle_id, r.round_number FROM simulation_battle_rounds r
      WHERE r.battle_id IN (${battleIds.map(() => '?').join(', ')})
        AND r.round_number = (SELECT MAX(x.round_number) FROM simulation_battle_rounds x WHERE x.battle_id = r.battle_id);`,
    battleIds
  );
  return new Map(rows.map((row) => [Number(row.battle_id), {
    roundNumber: Number(row.round_number)
  }]));
}

export { listLatestBattleRounds };
