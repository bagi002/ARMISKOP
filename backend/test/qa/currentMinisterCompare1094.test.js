import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { PERKS } from '../../../shared/government/governmentCatalog.js';

// REQ-SW-1476 (Issue #1094): uz kandidate stoji sadašnji ministar sa perkom, snagom i učinkom, da se uporede.
await import('../helpers/frontendFakeDom.js');
document.oninput = null;
const { React, assertSameNode, loadFrontendModule, mount } = await import('../helpers/frontendDomHarness.js');
const CandidatePicker = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/government/CandidatePicker.jsx', import.meta.url))).default;
const perkOf = (ministry) => PERKS.find((perk) => perk.ministry === ministry);
const person = (id, fullName, perk, perkLevel) => ({
  id, fullName, perkKey: perk.key, perkLabel: perk.label, perkMinistry: perk.ministry, perkXp: 0, level: 5, perkLevel, retirement: null
});
const candidates = [person(2, 'Nova Osoba', perkOf('defense'), 3)];
const pickerFor = (post) => React.createElement(CandidatePicker, {
  record: { state: { id: 2 }, posts: [post], rawPosts: [], candidates, turnNumber: 9 }, post, busy: false, onPick() {}, onBack() {}
});

test('sadašnji ministar stoji iznad kandidata sa istim podacima', async (t) => {
  globalThis.localStorage.removeItem('armiskop.candidateFilter');
  const holder = person(1, 'Sadašnji Ministar', perkOf('industry'), 7);
  const view = await mount(pickerFor({
    post: 'defense', label: 'Ministarstvo odbrane', holder, appointedTurn: 4,
    contribution: { perkKey: holder.perkKey, strength: 0.25, matching: false, breakIn: 1, effectText: 'Proizvodnja +2%' }
  }));
  t.after(() => view.unmount());
  const current = view.container.querySelector('.gov-current');
  for (const text of ['Sadašnji Ministar', 'sada na funkciji', `Perk ${holder.perkLabel} · 7/10`, '25%', 'Proizvodnja +2%', '1/3 bonusa', 'Na funkciji od poteza 4']) {
    assert.ok(current.textContent.includes(text), text);
  }
  assert.match(view.container.querySelector('.gov-candidates').textContent, /Nova Osoba[\s\S]*od sadašnjeg/);
});

test('prazno mjesto nema sadašnjeg nosioca', async (t) => {
  const view = await mount(pickerFor({ post: 'defense', label: 'Ministarstvo odbrane', holder: null }));
  t.after(() => view.unmount());
  assertSameNode(view.container.querySelector('.gov-current'), null);
});
