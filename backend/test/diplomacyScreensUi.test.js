import assert from 'node:assert/strict';
import test from 'node:test';
import { buildMinistryTabs, buildMinistryTiles, buildStateCards, resolveFocusId, resolveFocusOptions, resolveMinistryTab } from '../../frontend/src/utils/foreignMinistryUi.js';
import { toUnGameTabs, toUnStatTiles } from '../../frontend/src/utils/unScreenUi.js';
import { describeArchiveCount, moveEditionSelection } from '../../frontend/src/utils/chronicleArchiveUi.js';

// UI-10 (REQ-SW-591): Ministarstvo spoljnih poslova, UN u tokenima i arhiva hronike.
const states = [
  { id: 1, name: 'Alfa', color: '#aa0000', reputation: 12.4 },
  { id: 2, name: 'Beta', color: '#00aa00', reputation: -3 },
  { id: 3, name: 'Gama', color: null, reputation: 0 }
];
const relations = [{ stateAId: 1, stateBId: 2, value: 60 }, { stateAId: 1, stateBId: 3, value: -55 }];
const treaties = [{ id: 9, kind: 'alliance', stateAId: 2, stateBId: 1 }];

test('kartice drzava nose odnos prema izabranoj drzavi, ton i sporazume para', () => {
  const cards = buildStateCards({ focusId: 1, states, relations, treaties });
  assert.deepEqual(cards.map((card) => card.id), [2, 3]);
  assert.equal(cards[0].valueLabel, '+60');
  assert.equal(cards[0].level, 'friendly');
  assert.equal(cards[0].tone, 'green');
  assert.equal(cards[0].treaties.length, 1);
  assert.equal(cards[1].tone, 'red');
  assert.equal(cards[1].levelLabel, 'Neprijateljski');
  const fromGama = buildStateCards({ focusId: 3, states, relations: [], treaties });
  assert.ok(fromGama.every((card) => card.value === 0 && card.tone === 'neutral' && card.treaties.length === 0));
});

test('igrac bira samo svoje drzave, posmatrac gleda sve samo za citanje', () => {
  const player = resolveFocusOptions(states, { ownsState: (id) => id === 2 });
  assert.deepEqual(player.options.map((state) => state.id), [2]);
  assert.equal(player.readOnly, false);
  assert.equal(resolveFocusId(player.options, '1'), 2);
  const observer = resolveFocusOptions(states, { ownsState: () => false });
  assert.equal(observer.readOnly, true);
  assert.equal(resolveFocusId(observer.options, '3'), 3);
  assert.equal(resolveFocusId([], null), null);
});

test('plocice i tabovi ministarstva broje ponude i sporazume izabrane drzave', () => {
  const cards = buildStateCards({ focusId: 1, states, relations, treaties });
  const offers = [{ fromStateId: 2, toStateId: 1 }, { fromStateId: 2, toStateId: 3 }];
  const tiles = Object.fromEntries(buildMinistryTiles({ cards, focusState: states[0], offers, treaties }).map((tile) => [tile.key, tile]));
  assert.equal(tiles.reputation.value, '12');
  assert.equal(tiles.friends.value, '1');
  assert.equal(tiles.enemies.tone, 'red');
  assert.equal(tiles.offers.value, '1');
  assert.equal(tiles.offers.tone, 'gold');
  const tabs = buildMinistryTabs({ offers, treaties: [], casusBelli: [] });
  assert.equal(tabs.find((tab) => tab.key === 'offers').badge, 2);
  assert.equal(tabs.find((tab) => tab.key === 'treaties').badge, null);
  assert.equal(resolveMinistryTab('nepoznat'), 'states');
});

test('UN metrike i tabovi prelaze u tonove i oznake dizajn sistema', () => {
  const tiles = toUnStatTiles([{ key: 'v', label: 'Prekrsaji', value: 3, tone: 'alert' }, { key: 'm', label: 'Clanice', value: 5, tone: '' }]);
  assert.deepEqual(tiles.map((tile) => tile.tone), ['red', 'neutral']);
  assert.equal(tiles[0].value, '3');
  const tabs = toUnGameTabs([
    { key: 'compliance', label: 'Nadzor', hint: 'Sprovodjenje', badge: 2, badgeTone: 'alert' },
    { key: 'assembly', label: 'Skupstina', hint: 'Clanice', badge: 0, badgeTone: 'attention' }
  ]);
  assert.equal(tabs[0].badge, 2);
  assert.ok(tabs[0].alert);
  assert.equal(tabs[1].badge, null);
  assert.equal(tabs[1].alert, null);
});

test('arhiva hronike: strelice, Home i End biraju izdanje', () => {
  const editions = [{ turnNumber: 9 }, { turnNumber: 8 }, { turnNumber: 7 }];
  assert.equal(moveEditionSelection(editions, 9, 'ArrowDown'), 8);
  assert.equal(moveEditionSelection(editions, 9, 'ArrowUp'), 9);
  assert.equal(moveEditionSelection(editions, 8, 'End'), 7);
  assert.equal(moveEditionSelection(editions, 7, 'Home'), 9);
  assert.equal(moveEditionSelection(editions, 42, 'ArrowDown'), 9);
  assert.equal(moveEditionSelection(editions, 8, 'Enter'), 8);
  assert.equal(describeArchiveCount(null), 'ucitavanje');
  assert.equal(describeArchiveCount(editions), '3 izdanja');
});

test('povratak iz dosijea vraća tab i državu iz iste partije', async () => {
  const { ministryStateHref, ministryReturnPath } = await import('../../frontend/src/utils/diplomacyNavigationUi.js');
  const from = '/simulations/8/diplomacy?tab=matrix&state=6';
  const href = ministryStateHref(8, 6, true, from);
  const params = new URLSearchParams(href.split('?')[1]);
  assert.equal(params.get('tab'), 'relations');
  assert.equal(ministryReturnPath(params, 8), from);
  assert.equal(ministryReturnPath(params, 9), null);
  assert.equal(new URLSearchParams(ministryStateHref(8, 6, false, from).split('?')[1]).has('tab'), false);
});

test('dosije pošte razlikuje običnu ponudu i ponudu ujedinjenja', async () => {
  const { mailOfferHref } = await import('../../frontend/src/utils/diplomacyNavigationUi.js');
  assert.equal(mailOfferHref(8, { type: 'treaty_offer', offerId: 4, toStateId: 9 }), '/simulations/8/diplomacy?tab=offers&state=9&offer=4');
  assert.equal(mailOfferHref(8, { type: 'unification', unificationId: 4, toStateId: 9 }), '/simulations/8/diplomacy?tab=offers&state=9&unification=4');
});
