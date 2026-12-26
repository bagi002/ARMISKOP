import { MODERNIZATION_NAMES } from './modernizationNameTable.js';

const MAX_MODERNIZATION_LEVEL = 3;

// Naziv nivoa 1 ili 2 iz tabele nastavlja isti niz: "T-55M" na nivou 1 postaje "T-55AM2", a isto važi i ako je zadržan "T-55".
function findSeries(name, level) {
  if (Object.hasOwn(MODERNIZATION_NAMES, name)) return MODERNIZATION_NAMES[name];
  if (level === 0) return null;
  return Object.values(MODERNIZATION_NAMES).find((names) => names[level - 1] === name) ?? null;
}

// Model bez niza u tabeli dobija oznaku nivoa: "Leclerc M1", a naziv koji već ima oznaku kao M113 dobija "M113 Mod 1".
// Uklanja se samo oznaka sopstvenog nivoa, pa "HMMWV M1114" ostaje cijel i postaje "HMMWV M1114 Mod 1".
function numberedName(name, level) {
  const base = level > 0 ? name.replace(new RegExp(`\\s(?:M|Mod )${level}$`), '') : name;
  return `${base} ${/(^|\s)M\d/.test(base) ? 'Mod ' : 'M'}${level + 1}`;
}

// Predefinisani naziv poslije modernizacije sa nivoa `level` na sljedeći (REQ-SW-1473); null kad je nivo najviši.
function resolveModernizedName(name, level = 0) {
  const source = String(name ?? '').trim();
  const current = Number(level) || 0;
  if (!source || current >= MAX_MODERNIZATION_LEVEL) return null;
  return findSeries(source, current)?.[current] ?? numberedName(source, current);
}

// Nazivi svih preostalih nivoa, da igrač vidi cijeli niz prije odluke.
function listModernizedNames(name, level = 0) {
  const names = [];
  let current = String(name ?? '').trim();
  for (let step = Number(level) || 0; step < MAX_MODERNIZATION_LEVEL; step += 1) {
    current = resolveModernizedName(current, step);
    if (!current) break;
    names.push({ level: step + 1, name: current });
  }
  return names;
}

export { listModernizedNames, resolveModernizedName };
