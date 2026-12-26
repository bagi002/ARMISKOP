import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { PERKS } from '../../../shared/government/governmentCatalog.js';
import { describeRetirementOutlook } from '../../../shared/government/ministerRetirementPolicy.js';
import { filterCandidateRows, normalizeCandidateFilter, readCandidateFilter, resolveServedTurns } from '../../../frontend/src/utils/candidateFilterUi.js';

// Issue #748 (REQ-SW-1313): filteri pri imenovanju ministra — najveći staž i perk resora — pamte se za sljedeće imenovanje.
await import('../helpers/frontendFakeDom.js');
document.oninput = null;
const { React, click, findButton, loadFrontendModule, mount } = await import('../helpers/frontendDomHarness.js');
const CandidatePicker = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/government/CandidatePicker.jsx', import.meta.url))).default;
const h = React.createElement;
const TURN = 50;
const defensePerk = PERKS.find((perk) => perk.ministry === 'defense');
const industryPerk = PERKS.find((perk) => perk.ministry === 'industry');
const engineer = (id, fullName, graduatedTurn, perk) => ({
  id, fullName, perkKey: perk.key, perkLabel: perk.label, perkMinistry: perk.ministry, perkXp: 0, level: 5, perkLevel: 5,
  retirement: describeRetirementOutlook(graduatedTurn, TURN)
});
const candidates = [
  engineer(1, 'Ana Savić', 48, defensePerk),
  engineer(2, 'Marko Pavlović', 15, defensePerk),
  engineer(3, 'Jelena Božić', 40, industryPerk)
];
const record = { state: { id: 2 }, posts: [{ post: 'defense', holder: null }], rawPosts: [], candidates, turnNumber: TURN };
const post = { post: 'defense', label: 'Ministarstvo odbrane', holder: null };

const names = (view) => view.container.querySelectorAll('.gov-candidate')
  .map((row) => row.querySelector('strong').textContent.replace(' najbolji', ''));

// Lažni DOM ne preslikava atribut type u svojstvo, pa ga test postavlja kao u ostalim testovima formi.
async function setValue(input, value, type = 'input') {
  await React.act(async () => {
    if (type === 'click') {
      input.type = 'checkbox';
      input.checked = value;
      input._valueTracker?.setValue(String(!value));
    } else {
      input.type = 'number';
      const previous = input.value;
      input.value = String(value);
      input._valueTracker?.setValue(previous);
    }
    input.dispatchEvent(new Event(type, { bubbles: true }));
  });
}

test('staž se računa od diplome, a filter staža i perka sužava listu', () => {
  assert.equal(describeRetirementOutlook(15, TURN).servedTurns, 35);
  assert.equal(resolveServedTurns({ retirement: { remainingTurns: 30 } }), 10, 'stariji zapis bez staža');
  const rows = candidates.map((candidate) => ({ candidate, matching: candidate.perkMinistry === 'defense' }));
  const ids = (filter, options) => filterCandidateRows(rows, filter, options).map(({ candidate }) => candidate.id);
  assert.deepEqual(ids({ maxServedTurns: 20 }), [1, 3]);
  assert.deepEqual(ids({ onlyMatching: true }), [1, 2]);
  assert.deepEqual(ids({ onlyMatching: true }, { isPremier: true }), [1, 2, 3], 'premijer nema perk resora');
  assert.deepEqual(normalizeCandidateFilter({ maxServedTurns: '999' }), { maxServedTurns: 40, onlyMatching: false });
  assert.deepEqual(normalizeCandidateFilter({ maxServedTurns: '' }), { maxServedTurns: null, onlyMatching: false });
});

test('izbor ministra: staž najviše 20 poteza krije kandidata pred penzijom, filter ostaje za sljedeće imenovanje', async () => {
  globalThis.localStorage.removeItem('armiskop.candidateFilter');
  const picked = [];
  const view = await mount(h(CandidatePicker, { record, post, busy: false, onPick: (candidate) => picked.push(candidate.id), onBack: () => {} }));
  assert.deepEqual(names(view).sort(), ['Ana Savić', 'Jelena Božić', 'Marko Pavlović']);
  assert.match(view.container.textContent, /U službi 35 poteza/);

  await setValue(view.container.querySelector('.gov-picker-filter').querySelector('input'), 20);
  assert.deepEqual(names(view).sort(), ['Ana Savić', 'Jelena Božić']);
  assert.match(view.container.querySelector('.gov-picker-count').textContent, /Prikazano 2 od 3/);

  await setValue(view.container.querySelector('.gov-picker-filters').querySelector('[type="checkbox"]'), true, 'click');
  assert.deepEqual(names(view), ['Ana Savić']);
  await click(findButton(view.container.querySelector('.gov-candidate'), 'Imenuj'));
  assert.deepEqual(picked, [1]);
  assert.deepEqual(readCandidateFilter(), { maxServedTurns: 20, onlyMatching: true });
  await view.unmount();

  const again = await mount(h(CandidatePicker, { record, post, busy: false, onPick: () => {}, onBack: () => {} }));
  assert.deepEqual(names(again), ['Ana Savić'], 'filter važi i pri sljedećem otvaranju');
  await click(findButton(again.container, 'Poništi filtere'));
  assert.equal(names(again).length, 3);
  assert.deepEqual(readCandidateFilter(), { maxServedTurns: null, onlyMatching: false });
  await again.unmount();
});
