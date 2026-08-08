const MAX_MODERNIZATION_SUGGESTIONS = 10;

function normalizeModernizationNameKey(name) {
  return String(name ?? '')
    .trim()
    .toLocaleLowerCase('sr-Latn')
    .replaceAll('đ', 'dj')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function resolveModernizationSuggestions(presets, stack) {
  if (!stack) {
    return [];
  }

  const sourceKey = normalizeModernizationNameKey(stack.name);
  const sourceLevel = Number(stack.modernizationLevel ?? 0);

  if (!sourceKey) {
    return [];
  }

  const suggestions = [];
  const seenKeys = new Set();

  for (const preset of presets ?? []) {
    if (normalizeModernizationNameKey(preset?.sourceName) !== sourceKey) {
      continue;
    }

    if (Number(preset?.sourceModernizationLevel ?? 0) !== sourceLevel) {
      continue;
    }

    const modernizedName = String(preset?.modernizedName ?? '').trim();
    const modernizedKey = normalizeModernizationNameKey(modernizedName);

    if (!modernizedKey || seenKeys.has(modernizedKey)) {
      continue;
    }

    seenKeys.add(modernizedKey);
    suggestions.push(modernizedName);

    if (suggestions.length >= MAX_MODERNIZATION_SUGGESTIONS) {
      break;
    }
  }

  return suggestions;
}

function resolveDefaultModernizedName(suggestions, stack) {
  return suggestions[0] ?? stack?.name ?? '';
}

export { normalizeModernizationNameKey, resolveDefaultModernizedName, resolveModernizationSuggestions };
