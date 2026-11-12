import { all, run } from '../../config/database.js';
import { normalizeStrategyProfile } from '../../../../shared/government/index.js';

// Profil drzave i zakljucavanje budzeta (REQ-SW-411, REQ-SW-412).
async function loadStateStrategy(stateId) {
  const [row] = await all(
    'SELECT strategy_profile, strategy_profile_gm, strategy_calm_since, budget_override_until FROM simulation_states WHERE id = ?;',
    [stateId]
  );
  return {
    profile: normalizeStrategyProfile(row?.strategy_profile),
    gmProfile: normalizeStrategyProfile(row?.strategy_profile_gm),
    calmSince: row?.strategy_calm_since === null || row?.strategy_calm_since === undefined ? null : Number(row.strategy_calm_since),
    overrideUntil: row?.budget_override_until === null || row?.budget_override_until === undefined ? null : Number(row.budget_override_until)
  };
}

async function saveStrategyProfile(stateId, profile) {
  await run('UPDATE simulation_states SET strategy_profile = ? WHERE id = ?;', [normalizeStrategyProfile(profile), stateId]);
}

// GM bira profil: trenutni i "GM profil" (na koji premijer vraca posle mira).
async function saveGmStrategyProfile(stateId, profile) {
  const value = normalizeStrategyProfile(profile);
  await run('UPDATE simulation_states SET strategy_profile = ?, strategy_profile_gm = ? WHERE id = ?;', [value, value, stateId]);
}

async function saveCalmSince(stateId, turnNumber) {
  await run('UPDATE simulation_states SET strategy_calm_since = ? WHERE id = ?;', [turnNumber, stateId]);
}

async function saveBudgetOverride(stateId, untilTurn) {
  await run('UPDATE simulation_states SET budget_override_until = ? WHERE id = ?;', [untilTurn, stateId]);
}

export { loadStateStrategy, saveBudgetOverride, saveCalmSince, saveGmStrategyProfile, saveStrategyProfile };
