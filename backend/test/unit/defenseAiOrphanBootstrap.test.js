import assert from 'node:assert/strict';
import test from 'node:test';
import { isMilitaryAiOrphan } from '../../../shared/military/index.js';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

test('igrac sa vojskom bez mandata nije sirocad za Full AI bootstrap', () => {
  assert.equal(isMilitaryAiOrphan({ hasArmy: true, hasAnyEnabledMandate: false, hasDefenseGenerals: false }), false);
});

test('AI drzava sa vojskom bez defense.generals jeste sirocad (helper; bootstrap se ne zove u potezu)', () => {
  assert.equal(isMilitaryAiOrphan({ hasArmy: true, hasAnyEnabledMandate: true, hasDefenseGenerals: false }), true);
  assert.equal(isMilitaryAiOrphan({ hasArmy: true, hasAnyEnabledMandate: true, hasDefenseGenerals: true }), false);
});

test('applyDefenseTurns ne poziva ensureDefenseAiBootstrap', () => {
  const file = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../src/services/defense/defenseTurnService.js');
  const source = readFileSync(file, 'utf8');
  assert.equal(source.includes('ensureDefenseAiBootstrap'), false);
});