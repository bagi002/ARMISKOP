import { all } from '../config/database.js';
import { resolveBattleRound } from '../combat/battleRoundResolver.js';
import { applyGarrisonBonus } from './contactBattles/garrisonBonusRepository.js';
import { listEngagedStacks } from './simulationWarSharedRepository.js';

async function listActiveBattleRows(simulationId) {
  return all(
    `
      SELECT *
      FROM simulation_battles
      WHERE simulation_id = ? AND status = 'active'
      ORDER BY id ASC;
    `,
    [simulationId]
  );
}

function buildBattleRoundInput(battleRow) {
  return {
    id: Number(battleRow.id),
    mode: battleRow.origin === 'contact' ? 'contact' : 'front',
    roundNumber: Number(battleRow.rounds_played ?? 0) + 1,
    targetTerritory: Number(battleRow.target_territory),
    backlineTerritory: Number(battleRow.backline_territory),
    frontPosition: Number(battleRow.front_position),
    carriedDamage: {
      attacker: { air: battleRow.attacker_air_carry, ground: battleRow.attacker_ground_carry },
      defender: { air: battleRow.defender_air_carry, ground: battleRow.defender_ground_carry }
    }
  };
}

// Isti pocetni snapshot koristi i predlog kruga i njegovo izvrsenje pri sledecem potezu.
// Bitka susreta (REQ-SW-354): garnizon u gradu ulazi sa vecom odbranom.
async function computeBattleRound(battleRow) {
  const listed = await listEngagedStacks(Number(battleRow.id));
  const engagedStacks = battleRow.origin === 'contact' ? await applyGarrisonBonus(Number(battleRow.simulation_id), listed) : listed;
  const battle = buildBattleRoundInput(battleRow);
  const attackerStacks = engagedStacks.filter((stack) => stack.side === 'attacker');
  const defenderStacks = engagedStacks.filter((stack) => stack.side === 'defender');

  return {
    battle,
    attackerStacks,
    defenderStacks,
    roundResult: resolveBattleRound({ battle, attackerStacks, defenderStacks })
  };
}

export { computeBattleRound, listActiveBattleRows };
