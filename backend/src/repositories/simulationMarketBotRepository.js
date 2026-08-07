import { all, run } from '../config/database.js';

const defaultMarketBotSnapshot = {
  isEnabled: false,
  generationSequence: 0,
  lastRunYear: null,
  lastRunMonth: null,
  lastReleaseYear: null,
  lastReleaseMonth: null,
  lastAddedCount: 0,
  lastWithdrawnCount: 0,
  learnedWeaponCount: 0,
  updatedAt: null
};

function normalizeNullableNumber(value) {
  return value === null || value === undefined ? null : Number(value);
}

function normalizeMarketBotSettingRow(row, learnedWeaponCount = 0) {
  if (!row) {
    return { ...defaultMarketBotSnapshot, learnedWeaponCount };
  }

  return {
    isEnabled: Boolean(Number(row.is_enabled ?? 0)),
    generationSequence: Number(row.generation_sequence ?? 0),
    lastRunYear: normalizeNullableNumber(row.last_run_year),
    lastRunMonth: normalizeNullableNumber(row.last_run_month),
    lastReleaseYear: normalizeNullableNumber(row.last_release_year),
    lastReleaseMonth: normalizeNullableNumber(row.last_release_month),
    lastAddedCount: Number(row.last_added_count ?? 0),
    lastWithdrawnCount: Number(row.last_withdrawn_count ?? 0),
    learnedWeaponCount,
    updatedAt: row.updated_at ?? null
  };
}

async function getSimulationMarketBotSnapshot(simulationId) {
  const [settingRows, countRows] = await Promise.all([
    all(
      `
        SELECT
          is_enabled,
          generation_sequence,
          last_run_year,
          last_run_month,
          last_release_year,
          last_release_month,
          last_added_count,
          last_withdrawn_count,
          updated_at
        FROM simulation_market_bot_settings
        WHERE simulation_id = ?;
      `,
      [simulationId]
    ),
    all(
      `
        SELECT COUNT(*) AS learned_weapon_count
        FROM simulation_market_bot_learned_weapons
        WHERE simulation_id = ?;
      `,
      [simulationId]
    )
  ]);

  return normalizeMarketBotSettingRow(
    settingRows[0],
    Number(countRows[0]?.learned_weapon_count ?? 0)
  );
}

async function ensureSimulationExists(simulationId) {
  const [simulationRow] = await all('SELECT id FROM simulations WHERE id = ?;', [simulationId]);

  if (!simulationRow) {
    throw new Error('Simulacija nije pronadjena.');
  }
}

async function updateSimulationMarketBotSetting(simulationId, isEnabled) {
  await ensureSimulationExists(simulationId);
  await run(
    `
      INSERT INTO simulation_market_bot_settings (simulation_id, is_enabled)
      VALUES (?, ?)
      ON CONFLICT(simulation_id) DO UPDATE SET
        is_enabled = excluded.is_enabled,
        updated_at = CURRENT_TIMESTAMP;
    `,
    [simulationId, isEnabled ? 1 : 0]
  );

  return getSimulationMarketBotSnapshot(simulationId);
}

async function saveSimulationMarketBotRun(simulationId, runSummary) {
  await run(
    `
      INSERT INTO simulation_market_bot_settings (
        simulation_id,
        is_enabled,
        generation_sequence,
        last_run_year,
        last_run_month,
        last_release_year,
        last_release_month,
        last_added_count,
        last_withdrawn_count
      )
      VALUES (?, 1, ?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(simulation_id) DO UPDATE SET
        generation_sequence = excluded.generation_sequence,
        last_run_year = excluded.last_run_year,
        last_run_month = excluded.last_run_month,
        last_release_year = COALESCE(excluded.last_release_year, last_release_year),
        last_release_month = COALESCE(excluded.last_release_month, last_release_month),
        last_added_count = excluded.last_added_count,
        last_withdrawn_count = excluded.last_withdrawn_count,
        updated_at = CURRENT_TIMESTAMP;
    `,
    [
      simulationId,
      runSummary.generationSequence,
      runSummary.year,
      runSummary.month,
      runSummary.lastReleaseYear,
      runSummary.lastReleaseMonth,
      runSummary.addedCount,
      runSummary.withdrawnCount
    ]
  );
}

export {
  getSimulationMarketBotSnapshot,
  saveSimulationMarketBotRun,
  updateSimulationMarketBotSetting
};
