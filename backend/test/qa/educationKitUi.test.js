import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const SCOPE = [
  'frontend/src/components/NationalityCard.jsx',
  'frontend/src/components/education/StateKnowledgeIndex.jsx',
  'frontend/src/components/education/EngineerDetailPanel.jsx',
  'frontend/src/components/education/EngineerCells.jsx',
  'frontend/src/components/education/UniversityWorldCards.jsx',
  'frontend/src/components/education/UniversitiesWorldTable.jsx',
  'frontend/src/components/education/UniversityFocusEditor.jsx',
  'frontend/src/components/education/FactoryEngineerEffects.jsx',
  'frontend/src/components/education/StateEducationCard.jsx',
  'frontend/src/pages/SimulationUniversitiesPage.jsx',
  'frontend/src/pages/SimulationEngineersPage.jsx'
];

// Task 43 / REQ-SW-630: obrazovanje, inzenjeri i nacionalnosti na UI kitu.

test('FillBar i SegmentFillBar postoje u UI kitu', () => {
  const index = read('frontend/src/components/ui/index.js');
  assert.match(index, /FillBar/);
  assert.match(index, /SegmentFillBar/);
  assert.match(read('frontend/src/components/ui/FillBar.jsx'), /viewBox="0 0 100 6"/);
  assert.match(read('frontend/src/components/ui/SegmentFillBar.jsx'), /ui-segment-value/);
});

test('scope 43 nema starih klasa ni inline width/height/left traka', () => {
  const banned = /\b(panel-card|muted-text|form-message|dash-subhead)\b/;
  const barInline = /style=\{\{[^}]*(width|height|left)/;
  for (const rel of SCOPE) {
    const source = read(rel);
    assert.equal(banned.test(source), false, `${rel} ima zabranjenu klasu`);
    assert.equal(barInline.test(source), false, `${rel} ima inline traku`);
  }
});

test('NationalityCard je GamePanel; indeks znanja StatTile+SVG; inzenjer DossierHeader', () => {
  const nationality = read('frontend/src/components/NationalityCard.jsx');
  assert.match(nationality, /GamePanel/);
  assert.match(nationality, /EmptyState/);
  const knowledge = read('frontend/src/components/education/StateKnowledgeIndex.jsx');
  assert.match(knowledge, /StatTile/);
  assert.match(knowledge, /knowledge-scale-svg/);
  assert.match(knowledge, /SegmentFillBar/);
  const detail = read('frontend/src/components/education/EngineerDetailPanel.jsx');
  assert.match(detail, /DossierHeader/);
  assert.match(detail, /ErrorState/);
});
