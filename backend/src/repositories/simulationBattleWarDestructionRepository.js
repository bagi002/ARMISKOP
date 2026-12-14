import { all } from '../config/database.js';
import { resolveSideDestruction } from '../combat/warLifecyclePolicy.js';
import { settleSecessionDefeat } from './simulationWarPeaceRepository.js';
import { completeWar } from './simulationBattleSettlementRepository.js';
import { countActiveWeaponsForStates } from './simulationWarSharedRepository.js';

// Rat se zavrsava kada jednoj strani ne ostane naoruzanja (posle rundi bitaka).
async function listSideStateIds(warId, side) {
  const rows = await all(
    `
      SELECT DISTINCT state_id
      FROM simulation_war_participants
      WHERE war_id = ? AND side = ? AND status = 'active' AND state_id IS NOT NULL;
    `,
    [warId, side]
  );

  return rows.map((row) => Number(row.state_id));
}

async function resolveWarDestruction(warId, simulation) {
  const [sideAStateIds, sideBStateIds] = await Promise.all([listSideStateIds(warId, 'A'), listSideStateIds(warId, 'B')]);
  const [sideAWeaponCount, sideBWeaponCount] = await Promise.all([
    countActiveWeaponsForStates(sideAStateIds),
    countActiveWeaponsForStates(sideBStateIds)
  ]);
  const destruction = resolveSideDestruction({ sideAWeaponCount, sideBWeaponCount });

  if (!destruction.completionReason) {
    return null;
  }

  const [war] = await all('SELECT simulation_id FROM simulation_wars WHERE id = ?;', [warId]);
  const settlement = war && await settleSecessionDefeat(Number(war.simulation_id), warId, destruction.victoriousSide, simulation);
  if (settlement) return settlement.endedWar ? destruction : null;

  await completeWar(warId, {
    completionReason: destruction.completionReason,
    simulation,
    exitReason: 'side_destroyed'
  });

  return destruction;
}

export { resolveWarDestruction };
