import { all, run } from '../../config/database.js';
import { addToArmyPot, findBudgetArmy, saveArmyShares } from '../armyBudget/armyBudgetPotRepository.js';
import { withTransaction } from '../simulationWarWriteHelpers.js';
import { countOpenProcurement } from './defenseArmyBalanceRepository.js';

// Povlacenje viska vojske (REQ-SW-766): general, udio budzeta, novac i otvorena nabavka prelaze glavnoj vojsci.
const OPEN_PROCUREMENT = Object.freeze([
  ['simulation_procurement_contracts', "status = 'active'"],
  ['simulation_procurement_negotiations', "status = 'offered'"],
  ['simulation_procurement_tenders', "status IN ('open', 'development')"]
]);

async function needsRetirement(armyId) {
  const [mandates] = await all('SELECT COUNT(*) AS total FROM simulation_mandates WHERE army_id = ? AND enabled = 1;', [armyId]);
  const [share] = await all('SELECT percent FROM simulation_army_budget_shares WHERE army_id = ?;', [armyId]);
  const balance = (await findBudgetArmy(armyId))?.balance ?? 0;
  return Number(mandates.total) > 0 || Number(share?.percent ?? 0) > 0 || balance > 0 || (await countOpenProcurement(armyId)) > 0;
}

async function retireArmyToMain({ stateId, armyId, mainArmyId, mainReserveGroupId }) {
  await withTransaction(async () => {
    // Opcije ostaju upisane kao iskljucene, da ministar ne bi ponovo ukljucio generala ove vojske.
    await run('UPDATE simulation_mandates SET enabled = 0 WHERE army_id = ?;', [armyId]);
    await saveArmyShares(stateId, [{ armyId, percent: 0 }]);
    const balance = (await findBudgetArmy(armyId))?.balance ?? 0;
    if (balance > 0) {
      await addToArmyPot(mainArmyId, balance);
      await addToArmyPot(armyId, -balance);
    }
    for (const [table, condition] of OPEN_PROCUREMENT) {
      await run(`UPDATE ${table} SET army_id = ?, group_id = ?, holding_distribution = NULL WHERE army_id = ? AND ${condition};`,
        [mainArmyId, mainReserveGroupId, armyId]);
    }
  });
}

export { needsRetirement, retireArmyToMain };
