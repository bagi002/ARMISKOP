import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');

// REQ-SW-180: kalendar rata — citljiv datum + udaljenost, bez trake na praznim potezima.

test('procurementUi izvozi formatTurnDate i formatTurnDistance', () => {
  const source = readFileSync(join(root, 'frontend/src/utils/procurementUi.js'), 'utf8');
  assert.match(source, /function formatTurnDate/);
  assert.match(source, /function formatTurnDistance/);
  assert.match(source, /formatTurnDate,/);
  assert.match(source, /formatTurnDistance,/);
});

test('ObligationsCalendar dijeli datum i udaljenost; prazni potezi bez SVG trake', () => {
  const source = readFileSync(join(root, 'frontend/src/components/procurement/ObligationsCalendar.jsx'), 'utf8');
  assert.match(source, /formatTurnDate/);
  assert.match(source, /formatTurnDistance/);
  assert.match(source, /entry\.isEmpty \? null/);
  assert.doesNotMatch(source, /\{formatTurn\(/);
});
