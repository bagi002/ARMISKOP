import { all, run } from '../../config/database.js';
import { loadGeneralArmy } from '../general/generalArmyRepository.js';
import { findBudgetArmy } from '../armyBudget/armyBudgetPotRepository.js';

// Stanje vojski za raspored jedinica i brisanje prazne vojske (REQ-SW-451).
async function countOpenProcurement(armyId) {
  const [row] = await all(
    `SELECT (SELECT COUNT(*) FROM simulation_procurement_contracts WHERE army_id = ? AND status = 'active')
          + (SELECT COUNT(*) FROM simulation_procurement_negotiations WHERE army_id = ? AND status = 'offered')
          + (SELECT COUNT(*) FROM simulation_procurement_tenders WHERE army_id = ? AND status IN ('open', 'development')) AS total;`,
    [armyId, armyId, armyId]
  );
  return Number(row?.total) || 0;
}

// [{ armyId, name, units, unitCount, weaponCount, openProcurement, balance, atWar, hasAttackGoal }].
async function loadArmyBalanceInput(simulationId, armies, { atWar = false } = {}) {
  const result = [];
  for (const entry of armies) {
    const army = await loadGeneralArmy(simulationId, entry.armyId);
    const units = army.groups.filter((group) => group.type === 'unit' && !group.isDefault);
    const goals = entry.goals ?? [];
    result.push({
      armyId: entry.armyId, name: entry.name,
      units: units.map((group) => ({
        id: group.id, name: group.name,
        movable: group.parentId === null && group.zone === 'active' && !group.phase && !group.engagedBattleId
      })),
      unitCount: units.length,
      weaponCount: army.stacks.reduce((sum, stack) => sum + stack.quantity, 0),
      openProcurement: await countOpenProcurement(entry.armyId),
      balance: (await findBudgetArmy(entry.armyId))?.balance ?? 0,
      atWar: Boolean(atWar),
      hasAttackGoal: goals.some((goal) => goal.kind === 'attack_state' || goal.kind === 'liberate')
    });
  }
  return result;
}

// Mandat generala brisane vojske ne smije preci na novu vojsku sa istim ID-jem.
async function deleteArmyMandates(armyId) {
  await run('DELETE FROM simulation_mandates WHERE army_id = ?;', [armyId]);
}

export { countOpenProcurement, deleteArmyMandates, loadArmyBalanceInput };
