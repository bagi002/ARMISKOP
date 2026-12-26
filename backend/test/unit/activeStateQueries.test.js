import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// REQ-SW-643: svaki upit koji nabraja drzave partije mora izbaciti pripojene, osim upita za imena u istoriji.
const SRC = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../src');
const HISTORY_OR_INTERNAL = new Set([
  'config/schemas/unSchemaSeed.js',
  'config/schemas/nationalityModelMigration.js',
  'repositories/nationality/nationalityCatalogRepository.js',
  'repositories/nationality/nationalityCreationRepository.js',
  'repositories/unification/unificationRepository.js',
  'repositories/simulationChronicleWorldRepository.js',
  'repositories/simulationChronicleEducationEventsRepository.js'
]);
const NAME_LOOKUP = /^SELECT id, name FROM simulation_states WHERE simulation_id = \?;?$/;
const COLOR_LOOKUP = /^SELECT color FROM simulation_states/;

function sourceFiles(directory) {
  return fs.readdirSync(directory, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory()
    ? sourceFiles(path.join(directory, entry.name))
    : entry.name.endsWith('.js') ? [path.join(directory, entry.name)] : []));
}

test('liste igrivih drzava filtriraju absorbed_into_state_id', () => {
  const offenders = [];
  for (const file of sourceFiles(SRC)) {
    const relative = path.relative(SRC, file).split(path.sep).join('/');
    if (HISTORY_OR_INTERNAL.has(relative)) continue;
    for (const [, template, quoted] of fs.readFileSync(file, 'utf8').matchAll(/`([^`]*)`|'([^'\n]*)'/g)) {
      const sql = (template ?? quoted).replace(/\s+/g, ' ').trim();
      if (!/^SELECT\b/.test(sql) || NAME_LOOKUP.test(sql) || COLOR_LOOKUP.test(sql)) continue;
      const list = /FROM simulation_states(?: (?:AS )?\w+)?\s+WHERE (?:\w+\.)?simulation_id = \?(.*)$/.exec(sql);
      if (!list) continue;
      const rest = list[1];
      if (/\bid = \?|\bid IN \(|is_un_entity = 1|absorbed_into_state_id/.test(rest)) continue;
      offenders.push(`${relative}: ${sql.slice(0, 160)}`);
    }
  }
  assert.deepEqual(offenders, []);
});
