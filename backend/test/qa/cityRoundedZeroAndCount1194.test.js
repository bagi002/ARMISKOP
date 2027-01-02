// Zaokružen mali manjak je „0“, a broj fabrika na pregledu grada ima pravilan oblik (REQ-SW-1582).
import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { formatMoney } from '../../../shared/turnTasks/turnTaskPolicy.js';
import { loadFrontendModule } from '../helpers/frontendDomHarness.js';

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { formatRoundedCurrency, formatRoundedNumber } = load('utils/displayNumber.js');
const { buildCityProblems } = load('utils/cityOverviewUi.js');

test('mali manjak zaokružen na nulu nema minus', () => {
  assert.equal(formatRoundedCurrency(-2.17e-11), '0 EUR');
  assert.equal(formatRoundedNumber(-0.4), '0');
  assert.equal(formatMoney(-0.4), '0 EUR');
  assert.equal(formatRoundedCurrency(-1.6), '-2 EUR');
});

test('pregled grada broji fabrike pravilno', () => {
  const title = (count) => buildCityProblems({
    factories: Array.from({ length: count }, (_, id) => ({ id, name: `F${id}`, workers: 1, capacity: 2 }))
  }, []).find((problem) => problem.key === 'staff').title;
  assert.equal(title(1), 'F0');
  assert.equal(title(2), '2 fabrike');
  assert.equal(title(5), '5 fabrika');
});
