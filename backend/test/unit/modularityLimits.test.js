import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// REQ-SW-597: podijeljeni moduli i njihovi dijelovi ostaju ispod 200 linija.
const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const MAX_LINES = 200;

const MODULES = [
  'shared/government/foreignUnProposalPolicy.js',
  'shared/government/foreignUnProposalHelpers.js',
  'shared/government/foreignUnProposalPlans.js',
  'shared/government/educationMinisterPlanner.js',
  'shared/government/educationMinisterGoals.js',
  'shared/government/educationMinisterSurplus.js',
  'shared/government/educationMinisterSave.js',
  'backend/src/services/confederation/independenceService.js',
  'backend/src/services/confederation/independenceDeclareService.js',
  'backend/src/services/confederation/independenceRespondService.js',
  'backend/src/services/confederation/independenceServiceShared.js',
  'backend/src/routes/simulationRoutes.js',
  'backend/src/routes/simulationArmyRoutes.js',
  'backend/src/routes/simulationWarUnRoutes.js',
  'backend/src/repositories/simulationBattleRepository.js',
  'backend/src/repositories/simulationBattleCreateRepository.js',
  'backend/src/config/database.js',
  'backend/src/config/databaseConnection.js',
  'backend/src/config/databaseCoreSchema.js'
];

function lineCount(relativePath) {
  return readFileSync(join(ROOT, relativePath), 'utf8').trimEnd().split('\n').length;
}

test('REQ-SW-597: podijeljeni moduli imaju najvise 200 linija', () => {
  const oversized = MODULES
    .map((path) => ({ path, lines: lineCount(path) }))
    .filter((entry) => entry.lines > MAX_LINES);
  assert.deepEqual(oversized, []);
});
