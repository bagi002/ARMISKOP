// Imenovane konfiguracije izbora drzava na Statistika → Drzave (REQ-SW-716).
const PRESETS_PREFIX = 'armiskop.statistics.statesPresets.';
const MAX_PRESETS = 12;
const MAX_NAME_LENGTH = 48;

function presetsKey(simulationId) {
  return `${PRESETS_PREFIX}${Number(simulationId) || 0}`;
}

function cleanIds(ids) {
  return [...new Set((ids ?? []).map(Number).filter((id) => Number.isInteger(id) && id > 0))];
}

function cleanName(name) {
  return String(name ?? '').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME_LENGTH);
}

function normalizePreset(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const id = String(raw.id ?? '').trim();
  const name = cleanName(raw.name);
  const stateIds = cleanIds(raw.stateIds);
  if (!id || !name || stateIds.length === 0) return null;
  return { id, name, stateIds };
}

function readStatePresets(simulationId) {
  try {
    const raw = globalThis.localStorage?.getItem(presetsKey(simulationId));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.map(normalizePreset).filter(Boolean).slice(0, MAX_PRESETS);
  } catch {
    return [];
  }
}

function writeStatePresets(simulationId, presets) {
  try {
    const clean = (presets ?? []).map(normalizePreset).filter(Boolean).slice(0, MAX_PRESETS);
    if (clean.length === 0) {
      globalThis.localStorage?.removeItem(presetsKey(simulationId));
      return [];
    }
    globalThis.localStorage?.setItem(presetsKey(simulationId), JSON.stringify(clean));
    return clean;
  } catch {
    return presets ?? [];
  }
}

function createPresetId() {
  return `p${Date.now().toString(36)}${Math.floor(Math.random() * 1e4).toString(36)}`;
}

function saveStatePreset(simulationId, name, stateIds, existingId = null) {
  const label = cleanName(name);
  const ids = cleanIds(stateIds);
  if (!label || ids.length === 0) return { presets: readStatePresets(simulationId), preset: null, error: 'Unesi ime i bar jednu drzavu.' };
  const list = readStatePresets(simulationId);
  const duplicate = list.find((preset) => preset.name.toLowerCase() === label.toLowerCase() && preset.id !== existingId);
  if (duplicate) return { presets: list, preset: null, error: 'Konfiguracija s tim imenom vec postoji.' };
  if (!existingId && list.length >= MAX_PRESETS) {
    return { presets: list, preset: null, error: `Najvise ${MAX_PRESETS} konfiguracija po partiji.` };
  }
  let preset;
  const next = existingId
    ? list.map((entry) => {
      if (entry.id !== existingId) return entry;
      preset = { ...entry, name: label, stateIds: ids };
      return preset;
    })
    : [...list, (preset = { id: createPresetId(), name: label, stateIds: ids })];
  if (existingId && !preset) return { presets: list, preset: null, error: 'Konfiguracija nije pronadjena.' };
  return { presets: writeStatePresets(simulationId, next), preset, error: null };
}

function deleteStatePreset(simulationId, presetId) {
  const next = readStatePresets(simulationId).filter((preset) => preset.id !== presetId);
  return writeStatePresets(simulationId, next);
}

// Vraca ID-jeve iz konfiguracije koji jos postoje; null ako nema korisnih.
function resolvePresetStateIds(states, preset) {
  if (!preset?.stateIds?.length) return null;
  const valid = new Set((states ?? []).map((state) => Number(state.id)));
  const ids = cleanIds(preset.stateIds).filter((id) => valid.has(id));
  return ids.length > 0 ? ids : null;
}

// Konfiguracija je "aktivna" (oznacen cip) kada trenutni izbor ima tacno njene drzave (REQ-SW-716).
function isPresetActive(selectedIds, preset) {
  const own = cleanIds(preset?.stateIds);
  const current = new Set(cleanIds(selectedIds));
  return own.length > 0 && own.length === current.size && own.every((id) => current.has(id));
}

export {
  MAX_NAME_LENGTH,
  MAX_PRESETS,
  deleteStatePreset,
  isPresetActive,
  presetsKey,
  readStatePresets,
  resolvePresetStateIds,
  saveStatePreset,
  writeStatePresets
};
