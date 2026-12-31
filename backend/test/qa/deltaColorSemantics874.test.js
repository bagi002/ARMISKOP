import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { buildStateTrends } from '../../../frontend/src/utils/stateTrendsUi.js';

test('PaperFront boji pad nezaposlenosti i ratova zeleno, a rast crveno (#874)', () => {
  const source = readFileSync(new URL('../../../frontend/src/components/newspaper/PaperFront.jsx', import.meta.url), 'utf8');
  assert.match(source, /LOWER_IS_BETTER\s*=\s*new Set\(\['unemploymentPercent', 'activeWars'\]\)/);
  assert.match(source, /LOWER_IS_BETTER\.has\(stat\.key\) \? stat\.delta < 0 : stat\.delta > 0/);
  assert.match(source, /paper-delta \$\{deltaTone\(stat\)\}/);
});

test('buildStateTrends prikazuje „bez promjene“ kad se razlika zaokruži na 0,00 EUR (#874, REQ-SW-1508)', () => {
  const statistics = {
    states: [
      { id: 5, series: [{ turnNumber: 26, population: 1000, gdpPerCapita: 1200.0, unemploymentPercent: 10 }] }
    ]
  };
  const record = {
    state: { id: 5, population: 1000, employed: 900, unemployed: 100, gdpPerCapita: 1200.003 },
    education: { knowledge: { index: 50 } },
    armyPoints: 1000
  };
  const trends = buildStateTrends({ statistics, record });
  const gdp = trends.find((entry) => entry.key === 'gdpPerCapita');
  assert.equal(gdp.hint, 'bez promjene');
  assert.equal(gdp.direction, null);
});
