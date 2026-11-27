import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

// Podaci o nacionalnostima ugradjenih mapa (REQ-SW-644): nationalities/<id>.json nosi zivi sastav gradova i
// faktore nataliteta po naciji; shema rodjenih = sastav x faktor, normalizovano na 100 (jedna decimala).
// Opciono populations: { grad: broj stanovnika } - istorijska tezina grada (REQ-SW-710).
const DATA_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), 'nationalities');
const SCALE = 1000;

function deriveBirthShares(living, fertility) {
  const weights = Object.entries(living).map(([id, percent]) => [id, percent * (fertility[id] ?? 1)]);
  const total = weights.reduce((sum, [, weight]) => sum + weight, 0);
  const exact = weights.map(([id, weight]) => ({ id, value: (weight * SCALE) / total }));
  const units = new Map(exact.map(({ id, value }) => [id, Math.floor(value)]));
  let left = SCALE - [...units.values()].reduce((sum, value) => sum + value, 0);
  for (const { id } of [...exact].sort((a, b) => (b.value % 1) - (a.value % 1))) {
    if (left <= 0) break;
    units.set(id, units.get(id) + 1);
    left -= 1;
  }
  return Object.fromEntries([...units].filter(([, value]) => value > 0).map(([id, value]) => [id, value / 10]));
}

function loadPresetNationalities(mapId) {
  const file = path.join(DATA_DIR, `${mapId}.json`);
  if (!fs.existsSync(file)) return null;
  const source = JSON.parse(fs.readFileSync(file, 'utf8'));
  return {
    nationalities: source.nationalities,
    stateNationalities: source.stateNationalities,
    cities: Object.fromEntries(Object.entries(source.cities).map(([name, living]) => [
      name, {
        nationalities: living,
        birthNationalities: deriveBirthShares(living, source.fertility ?? {}),
        ...(source.populations?.[name] ? { population: source.populations[name] } : {})
      }
    ]))
  };
}

function withPresetNationalities(scenario, mapId) {
  const national = loadPresetNationalities(mapId);
  return national ? { ...(scenario ?? {}), ...national } : scenario;
}

export { DATA_DIR, deriveBirthShares, loadPresetNationalities, withPresetNationalities };
