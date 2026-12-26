import { resolveModernizedName } from '../../../shared/weapons/modernizationNames.js';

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

// Izbor naziva (REQ-SW-1473): ranije korišćeni nazivi, predefinisani naziv sljedećeg nivoa i sadašnji naziv.
function listModernizationNameOptions(suggestions, stack) {
  if (!stack) return [];
  const predefined = resolveModernizedName(stack.name, stack.modernizationLevel);
  const options = suggestions.filter((name) => name !== predefined && name !== stack.name).map((name) => ({ name, note: 'ranije korišćen' }));
  if (predefined) options.push({ name: predefined, note: 'predefinisan' });
  options.push({ name: stack.name, note: 'zadrži sadašnji naziv' });
  return options;
}

// Popunjava se posljednji naziv koji je igrač sam izabrao, inače predefinisani.
function resolveDefaultModernizedName(suggestions, stack) {
  return listModernizationNameOptions(suggestions, stack)[0]?.name ?? '';
}

export { listModernizationNameOptions, normalizeModernizationNameKey, resolveDefaultModernizedName, resolveModernizationSuggestions };
