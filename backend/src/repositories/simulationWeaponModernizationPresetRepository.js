import { all, run } from '../config/database.js';
import {
  mapWeaponModernizationPresetRow,
  normalizeWeaponModernizationNameKey
} from '../models/weaponModernizationPresetModel.js';

async function rememberWeaponModernizationPreset(simulationId, preset) {
  const sourceName = String(preset.sourceName ?? '').trim();
  const modernizedName = String(preset.modernizedName ?? '').trim();
  const sourceNameKey = normalizeWeaponModernizationNameKey(sourceName);
  const modernizedNameKey = normalizeWeaponModernizationNameKey(modernizedName);
  const sourceModernizationLevel = Number(preset.sourceModernizationLevel ?? 0);

  if (!sourceNameKey || !modernizedNameKey) {
    return;
  }

  if (!Number.isInteger(sourceModernizationLevel) || sourceModernizationLevel < 0 || sourceModernizationLevel > 2) {
    return;
  }

  await run(
    `
      INSERT INTO simulation_weapon_modernization_presets (
        simulation_id, source_name, source_name_key, source_modernization_level,
        modernized_name, modernized_name_key
      )
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(simulation_id, source_name_key, source_modernization_level, modernized_name_key) DO UPDATE SET
        source_name = excluded.source_name,
        modernized_name = excluded.modernized_name,
        usage_count = usage_count + 1,
        last_used_at = CURRENT_TIMESTAMP;
    `,
    [simulationId, sourceName, sourceNameKey, sourceModernizationLevel, modernizedName, modernizedNameKey]
  );
}

async function listWeaponModernizationPresets(simulationId, filters = {}) {
  const conditions = ['simulation_id = ?'];
  const params = [simulationId];
  const sourceNameKey = filters.sourceName === undefined ? null : normalizeWeaponModernizationNameKey(filters.sourceName);

  if (sourceNameKey) {
    conditions.push('source_name_key = ?');
    params.push(sourceNameKey);
  }

  if (filters.modernizationLevel !== undefined && filters.modernizationLevel !== null) {
    conditions.push('source_modernization_level = ?');
    params.push(Number(filters.modernizationLevel));
  }

  const rows = await all(
    `
      SELECT
        id, simulation_id, source_name, source_modernization_level,
        modernized_name, usage_count, last_used_at
      FROM simulation_weapon_modernization_presets
      WHERE ${conditions.join(' AND ')}
      ORDER BY last_used_at DESC, usage_count DESC, id DESC;
    `,
    params
  );

  return rows.map(mapWeaponModernizationPresetRow);
}

function matchesPresetFilters(preset, filters) {
  const sourceNameKey = filters.sourceName === undefined ? null : normalizeWeaponModernizationNameKey(filters.sourceName);

  if (sourceNameKey && normalizeWeaponModernizationNameKey(preset.sourceName) !== sourceNameKey) {
    return false;
  }

  if (filters.modernizationLevel !== undefined && filters.modernizationLevel !== null) {
    return preset.sourceModernizationLevel === Number(filters.modernizationLevel);
  }

  return true;
}

function dropAmbiguousDerivedRows(rows) {
  const sourceNameKeysByTarget = new Map();

  for (const row of rows) {
    const targetKey = [
      row.market_weapon_id,
      row.source_modernization_level,
      normalizeWeaponModernizationNameKey(row.modernized_name)
    ].join('|');

    if (!sourceNameKeysByTarget.has(targetKey)) {
      sourceNameKeysByTarget.set(targetKey, new Set());
    }

    sourceNameKeysByTarget.get(targetKey).add(normalizeWeaponModernizationNameKey(row.source_name));
  }

  return rows.filter((row) => {
    const targetKey = [
      row.market_weapon_id,
      row.source_modernization_level,
      normalizeWeaponModernizationNameKey(row.modernized_name)
    ].join('|');

    return sourceNameKeysByTarget.get(targetKey).size === 1;
  });
}

async function listDerivedWeaponModernizationPresets(simulationId, filters = {}) {
  const rows = await all(
    `
      SELECT
        source_stack.market_weapon_id AS market_weapon_id,
        source_stack.name AS source_name,
        source_stack.modernization_level AS source_modernization_level,
        modernized_stack.name AS modernized_name,
        MAX(modernized_stack.id) AS last_stack_id
      FROM simulation_army_weapon_stacks source_stack
      INNER JOIN simulation_army_weapon_stacks modernized_stack
        ON modernized_stack.simulation_id = source_stack.simulation_id
       AND modernized_stack.market_weapon_id = source_stack.market_weapon_id
       AND modernized_stack.modernization_level = source_stack.modernization_level + 1
      WHERE source_stack.simulation_id = ?
        AND source_stack.market_weapon_id IS NOT NULL
        AND source_stack.modernization_level < 3
        AND modernized_stack.name <> source_stack.name
      GROUP BY
        source_stack.market_weapon_id,
        source_stack.name,
        source_stack.modernization_level,
        modernized_stack.name
      ORDER BY last_stack_id DESC;
    `,
    [simulationId]
  );

  return dropAmbiguousDerivedRows(rows)
    .map((row) => ({
      id: null,
      simulationId: Number(simulationId),
      sourceName: row.source_name,
      sourceModernizationLevel: Number(row.source_modernization_level),
      modernizedName: row.modernized_name,
      usageCount: 0,
      lastUsedAt: null,
      isDerived: true
    }))
    .filter((preset) => matchesPresetFilters(preset, filters));
}

export { listDerivedWeaponModernizationPresets, listWeaponModernizationPresets, rememberWeaponModernizationPreset };
