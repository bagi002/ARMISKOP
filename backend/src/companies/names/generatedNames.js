// Oznake koje pravi firma kad stvarnih vise nema ili im jos nije vrijeme (REQ-SW-321, REQ-SW-1488).
const LETTER_CATEGORIES = new Set(['aircraft', 'helicopters', 'pvo']);
const NUMBERED_SUFFIXES = ['A1', 'A2', 'A3', 'A4', 'A5', 'A6', 'A7', 'A8'];
const VERSION_SUFFIXES = Object.freeze({
  eastern: () => ['A', 'B', 'M', 'M1', 'M2', 'M3', 'M4', 'M5'],
  western: (category) => (LETTER_CATEGORIES.has(category) ? ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'] : NUMBERED_SUFFIXES),
  european: (category) => (LETTER_CATEGORIES.has(category) ? ['B', 'C', 'D', 'E', 'F', 'G'] : NUMBERED_SUFFIXES)
});
const FAMILY_PATTERNS = Object.freeze({
  eastern: {
    small_arms: ['AK-', 101, 1], tanks: ['T-', 94, 2], armored_vehicles: ['BMP-', 5, 1], artillery: ['2S', 41, 2],
    pvo: ['S-', 550, 50], helicopters: ['Mi-', 40, 2], aircraft: ['Su-', 59, 2]
  },
  western: {
    small_arms: ['M', 27, 2], tanks: ['M', 12, 2], armored_vehicles: ['M', 1330, 10], artillery: ['M', 1310, 10],
    pvo: ['MIM-', 130, 2], helicopters: ['AH-', 80, 2], aircraft: ['F-', 38, 2]
  }
});
// Sopstveni projekat dok stvarnoj porodici jos nije vrijeme: "Objekat 101", "XM-101", "Projekat 101".
const PROTOTYPE_PREFIXES = Object.freeze({ eastern: 'Objekat ', western: 'XM-', european: 'Projekat ' });
const PROTOTYPE_START = 101;
const VARIANT_SUFFIXES = Object.freeze({ economy: 'E', specialized: 'S' });
const YEAR_MARK = /\sM(\d{3,4})(?:\/\d+)?$/;

// "T-72"+"A" -> "T-72A"; "M1 Abrams"+"A1" -> "M1A1 Abrams"; "Leopard 2"+"A4" -> "Leopard 2A4"; "Gripen"+"C" -> "Gripen C".
function appendDesignationSuffix(name, suffix) {
  const tokens = String(name).split(' ');

  if (tokens.length > 1 && /\d/.test(tokens[0])) {
    tokens[0] = `${tokens[0]}${suffix}`;
    return tokens.join(' ');
  }

  return /\d$/.test(name) ? `${name}${suffix}` : `${name} ${suffix}`;
}

function generateVersionName(family, versionIndex, style, category) {
  const suffixes = (VERSION_SUFFIXES[style] ?? VERSION_SUFFIXES.eastern)(category);
  const generated = suffixes
    .map((suffix) => appendDesignationSuffix(family.root, suffix))
    .filter((candidate) => !family.versions.includes(candidate));
  const position = versionIndex - family.versions.length;

  return generated[position] ?? appendDesignationSuffix(family.root, `${suffixes[suffixes.length - 1]}${position}`);
}

// Ekonomicna varijanta dobija sufiks E, specijalizovana S, uz poslednju oznaku sa brojem.
function resolveVariantName(versionName, variant) {
  const suffix = VARIANT_SUFFIXES[variant];

  if (!suffix) {
    return versionName;
  }

  const mark = String(versionName).match(YEAR_MARK)?.[0] ?? '';
  const tokens = String(versionName).slice(0, String(versionName).length - mark.length).split(' ');
  const digitIndex = tokens.map((token) => /\d/.test(token)).lastIndexOf(true);

  if (digitIndex < 0) {
    return `${tokens.join(' ')}-${suffix}${mark}`;
  }

  tokens[digitIndex] = `${tokens[digitIndex]}${suffix}`;
  return `${tokens.join(' ')}${mark}`;
}

function generateFamilyRoot(category, style, usedFamilies, roots) {
  const pattern = FAMILY_PATTERNS[style]?.[category];

  if (pattern) {
    const [prefix, start, step] = pattern;
    for (let number = start; number < start + step * 500; number += step) {
      const candidate = `${prefix}${number}`;
      if (!usedFamilies.has(candidate)) return candidate;
    }
  }

  for (let generation = 1; generation < 50; generation += 1) {
    const suffix = generation === 1 ? 'NG' : `NG${generation}`;
    const candidate = roots.map((root) => `${root} ${suffix}`).find((root) => !usedFamilies.has(root));
    if (candidate) return candidate;
  }

  throw new Error('Registar naziva je iscrpljen za ovu kategoriju.');
}

function generatePrototypeRoot(style, usedFamilies) {
  const prefix = PROTOTYPE_PREFIXES[style] ?? PROTOTYPE_PREFIXES.european;
  let number = PROTOTYPE_START;
  while (usedFamilies.has(`${prefix}${number}`)) number += 1;
  return `${prefix}${number}`;
}

function stripYearMark(name) {
  return String(name ?? '').replace(YEAR_MARK, '');
}

function readYearMark(name) {
  const match = String(name ?? '').match(YEAR_MARK);
  return match ? Number(match[1]) : null;
}

// Poboljsanje poznatog modela prije sljedece stvarne verzije nosi godinu: "T-34-85 M1947"; drugo iste godine "M1947/2".
function markYear(name, year, takenNames) {
  const marked = `${stripYearMark(name)} M${year}`;
  if (!takenNames.has(marked)) return marked;
  let ordinal = 2;
  while (takenNames.has(`${marked}/${ordinal}`)) ordinal += 1;
  return `${marked}/${ordinal}`;
}

export {
  appendDesignationSuffix, generateFamilyRoot, generatePrototypeRoot, generateVersionName, markYear, readYearMark, resolveVariantName, stripYearMark
};
