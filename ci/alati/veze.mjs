import path from 'node:path';

// Izdvaja iz izvora fajla sve na šta on pokazuje: uvoze, pročitane fajlove i pregledane foldere.
// Testovi često sastavljaju putanju (`../../../frontend/src/${ime}.jsx`), pa se svaki šablon spaja sa svim
// tekstovima iz istog fajla. Višak veza pokreće test više; propuštena veza bi sakrila grešku.
const CODE = /\.(?:js|jsx|mjs|cjs)$/;
const CSS_IMPORT = /@import\s+(?:url\()?['"]([^'"]+)['"]/g;
const LITERAL = /'((?:[^'\\\n]|\\.)*)'|"((?:[^"\\\n]|\\.)*)"/g;
const TEMPLATE = /`((?:[^`\\]|\\.)*)`/g;
const PATHLIKE = /^[\w@./ -]+$/;
const READS_FOLDER = /\breaddir(?:Sync)?\b|\bexpress\.static\b/;
const IMPORT = /\bfrom\s+['"]([^'"]+)['"]|\bimport\s*\(\s*['"]([^'"]+)['"]|^\s*import\s+['"]([^'"]+)['"]/gm;

const withoutComments = (source) => source
  .replace(/\/\*[\s\S]*?\*\//g, ' ')
  .replace(/^\s*\/\/.*$/gm, ' ');

function readStrings(source) {
  const text = withoutComments(source);
  const literals = new Set();
  const templates = [];
  for (const match of text.matchAll(LITERAL)) literals.add(match[1] ?? match[2]);
  for (const [, body] of text.matchAll(TEMPLATE)) {
    if (!body.includes('${')) literals.add(body);
    else {
      const prefix = body.slice(0, body.indexOf('${'));
      const suffix = body.slice(body.lastIndexOf('}') + 1);
      if (PATHLIKE.test(prefix || '/') && (suffix === '' || PATHLIKE.test(suffix))) templates.push({ prefix, suffix });
    }
  }
  return { literals: [...literals].filter((value) => value && PATHLIKE.test(value)), templates };
}

function createResolver(files, folders) {
  const resolveFile = (target) => [target, `${target}.js`, `${target}.jsx`, `${target}/index.js`, `${target}/index.jsx`]
    .find((candidate) => files.has(candidate));

  return function resolveReferences(file, source) {
    const dir = path.posix.dirname(file);
    const targets = new Set();
    const scanned = new Set();
    const imports = new Set();
    const add = (joined, scanFolders) => {
      const target = path.posix.normalize(joined).replace(/\/$/, '');
      const found = resolveFile(target);
      if (found && found !== file) targets.add(found);
      if (scanFolders && folders.has(target)) scanned.add(target);
      return Boolean(found);
    };

    if (file.endsWith('.css')) {
      for (const [, target] of source.matchAll(CSS_IMPORT)) add(path.posix.join(dir, target), false);
      return { targets, scanned, imports };
    }
    if (!CODE.test(file)) return { targets, scanned, imports };

    for (const match of withoutComments(source).matchAll(IMPORT)) {
      const specifier = match[1] ?? match[2] ?? match[3];
      const found = specifier.startsWith('.') && resolveFile(path.posix.join(dir, specifier));
      if (found) { imports.add(found); targets.add(found); }
    }
    const { literals, templates } = readStrings(source);
    const scans = READS_FOLDER.test(source);
    literals.filter((value) => value.startsWith('.')).forEach((value) => add(path.posix.join(dir, value), scans));
    // path.join(dirname, 'podaci') uz čitanje fajlova: sadržaj tog podfoldera je ulaz modula.
    if (/\breadFile/.test(source)) {
      literals.map((value) => path.posix.join(dir, value)).filter((value) => value !== dir && value.startsWith(`${dir}/`) && folders.has(value))
        .forEach((value) => scanned.add(value));
    }

    // Osnove na koje fajl dodaje imena: folderi iz njegovih relativnih putanja i počeci šablona. Test uz to
    // često čita ekran preko pomoćne funkcije koja kreće od korijena ili od frontend/src.
    const bases = new Set(file.startsWith('backend/test/') ? ['.', 'frontend/src'] : []);
    [...literals, ...templates.map((template) => template.prefix)]
      .filter((value) => value.startsWith('.'))
      .map((value) => path.posix.join(dir, value).replace(/\/$/, ''))
      .filter((value) => folders.has(value) || value === '.')
      .forEach((value) => bases.add(value));
    for (const base of bases) {
      for (const value of literals) if (/[/.]/.test(value)) add(path.posix.join(base, value), scans);
    }
    for (const { prefix, suffix } of templates) {
      const starts = prefix.startsWith('.') ? [path.posix.join(dir, prefix)] : [...bases].map((base) => `${base}/${prefix}`);
      const hits = starts.flatMap((start) => literals.map((value) => add(`${start}${value}${suffix}`, scans)));
      // Ime dolazi iz podataka, a ne iz teksta u fajlu: tada važi cijeli folder iz šablona.
      if (prefix.startsWith('.') && !hits.includes(true)) {
        const folder = path.posix.join(dir, prefix).replace(/\/$/, '');
        if (folders.has(folder)) scanned.add(folder);
      }
    }
    return { targets, scanned, imports };
  };
}

export { createResolver, readStrings };
