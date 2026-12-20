import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');

const SCOPE = [
  'frontend/src/components/statistics/StatisticsOverviewPanel.jsx',
  'frontend/src/components/statistics/StatisticsLeaderCards.jsx',
  'frontend/src/components/statistics/StatisticsOverviewTable.jsx',
  'frontend/src/components/statistics/StatisticsMetricPanel.jsx',
  'frontend/src/components/StatisticsStatesPanel.jsx',
  'frontend/src/components/StatisticsArmiesPanel.jsx',
  'frontend/src/components/StatisticsNationalityView.jsx',
  'frontend/src/components/StatisticsLineChart.jsx',
  'frontend/src/components/StatisticsSeriesPicker.jsx',
  'frontend/src/components/StatisticsSummaryTable.jsx',
  'frontend/src/components/chronicle/ChronicleArchiveList.jsx',
  'frontend/src/components/chronicle/ChronicleArchivePanel.jsx',
  'frontend/src/components/chronicle/ChronicleReaderPanel.jsx',
  'frontend/src/pages/SimulationChroniclePage.jsx'
];

// Task 45 / REQ-SW-631: statistika i hronika na UI kitu.

test('scope 45 nema starih klasa ni inline width/height/left', () => {
  const banned = /\b(panel-card|muted-text|form-message|dash-subhead)\b/;
  const barInline = /style=\{\{[^}]*(width|height|left)/;
  for (const rel of SCOPE) {
    const source = read(rel);
    assert.equal(banned.test(source), false, `${rel} ima zabranjenu klasu`);
    assert.equal(barInline.test(source), false, `${rel} ima inline traku`);
  }
});

test('paneli i lideri na GamePanel/StatTile; arhiva je vremenska linija', () => {
  assert.match(read('frontend/src/components/statistics/StatisticsOverviewPanel.jsx'), /GamePanel/);
  assert.match(read('frontend/src/components/StatisticsStatesPanel.jsx'), /GamePanel/);
  assert.match(read('frontend/src/components/StatisticsArmiesPanel.jsx'), /EmptyState/);
  assert.match(read('frontend/src/components/statistics/StatisticsLeaderCards.jsx'), /StatTile/);
  assert.match(read('frontend/src/components/StatisticsLineChart.jsx'), /EmptyState/);
  assert.match(read('frontend/src/components/chronicle/ChronicleArchivePanel.jsx'), /ErrorState/);
  assert.match(read('frontend/src/components/chronicle/ChronicleReaderPanel.jsx'), /ErrorState/);
  assert.match(read('frontend/src/components/chronicle/ChronicleArchiveList.jsx'), /chronicle-timeline/);
});
