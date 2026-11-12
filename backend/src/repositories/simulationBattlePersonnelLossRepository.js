import { all, run } from '../config/database.js';
import { resolveCrewLosses } from '../../../shared/weapons/unitFormationPolicy.js';
import { sendGroupExcessToReserve } from './simulationArmyExcessRepository.js';

// Poginula posada (REQ-SW-322): svaki izgubljen komad ubija posadu jedinice, ne vise od njenih ljudi;
// poginuli trajno nestaju, a visak naoruzanja posle pogibije ide u Rezervu.
async function applyCrewLosses(simulationId, casualties) {
  const deathsByGroup = new Map();
  for (const casualty of casualties) {
    if (casualty.groupId === null || casualty.groupId === undefined) continue;
    const key = Number(casualty.groupId);
    const entry = deathsByGroup.get(key) ?? { armyId: Number(casualty.armyId), deaths: 0 };
    entry.deaths += resolveCrewLosses(casualty.category, casualty.lostQuantity);
    deathsByGroup.set(key, entry);
  }

  for (const [groupId, { armyId, deaths }] of deathsByGroup) {
    if (deaths <= 0) continue;
    const [row] = await all('SELECT personnel FROM simulation_army_groups WHERE id = ?;', [groupId]);
    if (!row || Number(row.personnel) <= 0) continue;
    await run('UPDATE simulation_army_groups SET personnel = MAX(0, personnel - ?) WHERE id = ?;', [deaths, groupId]);
    await sendGroupExcessToReserve(simulationId, armyId, groupId);
  }
}

export { applyCrewLosses };
