import { all, run } from '../../config/database.js';
import { normalizeBattleRules } from '../../../../shared/movement/index.js';

// Pravila bitaka po simulaciji (REQ-SW-358); bez zapisa vaze podrazumijevana.
async function loadBattleRules(simulationId) {
  const [row] = await all('SELECT battle_rules FROM simulations WHERE id = ?;', [simulationId]);
  return normalizeBattleRules(row?.battle_rules ?? null);
}

async function saveBattleRules(simulationId, rules) {
  const normalized = normalizeBattleRules(rules);
  await run('UPDATE simulations SET battle_rules = ? WHERE id = ?;', [JSON.stringify(normalized), simulationId]);
  return normalized;
}

export { loadBattleRules, saveBattleRules };
