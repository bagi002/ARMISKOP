function normalizeWeaponModernizationNameKey(name) {
  return String(name ?? '')
    .trim()
    .toLocaleLowerCase('sr-Latn')
    .replaceAll('đ', 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function mapWeaponModernizationPresetRow(row) {
  return {
    id: Number(row.id),
    simulationId: Number(row.simulation_id),
    sourceName: row.source_name,
    sourceModernizationLevel: Number(row.source_modernization_level),
    modernizedName: row.modernized_name,
    usageCount: Number(row.usage_count ?? 0),
    lastUsedAt: row.last_used_at
  };
}

export { mapWeaponModernizationPresetRow, normalizeWeaponModernizationNameKey };
