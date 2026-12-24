import {
  listDerivedWeaponModernizationPresets,
  listWeaponModernizationPresets
} from '../repositories/simulationWeaponModernizationPresetRepository.js';
import { ensureSimulationExists } from '../repositories/simulationArmyStructureShared.js';
import { normalizeWeaponModernizationNameKey } from '../models/weaponModernizationPresetModel.js';
import { parsePositiveInteger } from './simulationArmyStructureValidation.js';

const MAX_SOURCE_MODERNIZATION_LEVEL = 2;

function normalizeModernizationLevelFilter(value) {
  if (value === undefined || value === null || value === '') {
    return null;
  }

  const parsed = Number(value);

  if (!Number.isInteger(parsed) || parsed < 0 || parsed > MAX_SOURCE_MODERNIZATION_LEVEL) {
    throw new Error(`Nivo modernizacije mora biti cijeli broj u opsegu 0-${MAX_SOURCE_MODERNIZATION_LEVEL}.`);
  }

  return parsed;
}

function normalizeSourceNameFilter(value) {
  if (value === undefined || value === null) {
    return undefined;
  }

  const normalized = String(value).trim();

  return normalized ? normalized : undefined;
}

function resolvePresetKey(preset) {
  return [
    normalizeWeaponModernizationNameKey(preset.sourceName),
    preset.sourceModernizationLevel,
    normalizeWeaponModernizationNameKey(preset.modernizedName)
  ].join('|');
}

function mergeWeaponModernizationPresets(rememberedPresets, derivedPresets) {
  const mergedPresets = [...rememberedPresets];
  const seenKeys = new Set(rememberedPresets.map((preset) => resolvePresetKey(preset)));

  for (const derivedPreset of derivedPresets) {
    const presetKey = resolvePresetKey(derivedPreset);

    if (seenKeys.has(presetKey)) {
      continue;
    }

    seenKeys.add(presetKey);
    mergedPresets.push(derivedPreset);
  }

  return mergedPresets;
}

async function listWeaponModernizationPresetRecords(simulationIdValue, query = {}) {
  const simulationId = parsePositiveInteger(simulationIdValue, 'ID simulacije');
  await ensureSimulationExists(simulationId);

  const filters = {
    sourceName: normalizeSourceNameFilter(query.sourceName),
    modernizationLevel: normalizeModernizationLevelFilter(query.modernizationLevel)
  };

  const [rememberedPresets, derivedPresets] = await Promise.all([
    listWeaponModernizationPresets(simulationId, filters),
    listDerivedWeaponModernizationPresets(simulationId, filters)
  ]);

  return mergeWeaponModernizationPresets(rememberedPresets, derivedPresets);
}

export { listWeaponModernizationPresetRecords };
