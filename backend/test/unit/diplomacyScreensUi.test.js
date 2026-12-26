import assert from 'node:assert/strict';
import test from 'node:test';
import { publicDiplomacyForViewer, resolveWorldDiplomacyTab } from '../../../frontend/src/utils/worldDiplomacyUi.js';
import { toUnGameTabs, toUnStatTiles } from '../../../frontend/src/utils/unScreenUi.js';
import { describeArchiveCount, moveEditionSelection } from '../../../frontend/src/utils/chronicleArchiveUi.js';

test('Karta uključuje odnose svih država, a javni sporazumi čuvaju isti opseg', () => {
  const states = [{ id: 1 }, { id: 2 }, { id: 3 }];
  const ownPair = { stateAId: 1, stateBId: 2, value: 60 };
  const publicPair = { stateAId: 2, stateBId: 3, value: -15 };
  const publicTreaty = { ...publicPair, status: 'active', noticeTurn: 8 };
  const expired = { ...publicPair, status: 'expired' };
  const record = {
    states, relations: [ownPair, publicPair], treaties: [{ ...ownPair, status: 'active' }, publicTreaty, expired],
    offers: [{ fromStateId: 2, toStateId: 3 }], events: []
  };
  const viewer = publicDiplomacyForViewer(record, { ownsState: (id) => id === 1 });
  assert.deepEqual(viewer, { states, relations: [ownPair, publicPair], treaties: [publicTreaty] });
  assert.equal(publicDiplomacyForViewer(record, { canUseGmTools: true }).treaties.length, 2);
  assert.equal(resolveWorldDiplomacyTab('states'), 'map');
  assert.equal(resolveWorldDiplomacyTab('treaties'), 'treaties');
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
  assert.equal(describeArchiveCount(null), 'učitavanje');
  assert.equal(describeArchiveCount(editions), '3 izdanja');
});

test('povratak iz dosijea vraća tab i državu iz iste partije', async () => {
  const { ministryStateHref, ministryReturnPath } = await import('../../../frontend/src/utils/diplomacyNavigationUi.js');
  const from = '/simulations/8/diplomacy?tab=matrix&state=6';
  const href = ministryStateHref(8, 6, true, from);
  const params = new URLSearchParams(href.split('?')[1]);
  assert.equal(params.get('tab'), 'relations');
  assert.equal(ministryReturnPath(params, 8), from);
  assert.equal(ministryReturnPath(params, 9), null);
  assert.equal(new URLSearchParams(ministryStateHref(8, 6, false, from).split('?')[1]).has('tab'), false);
});

test('dosije pošte razlikuje običnu ponudu i ponudu ujedinjenja', async () => {
  const { mailOfferHref, ministryReturnPath } = await import('../../../frontend/src/utils/diplomacyNavigationUi.js');
  const treaty = mailOfferHref(8, { id: 'offer-4', type: 'treaty_offer', offerId: 4, toStateId: 9 });
  const unification = mailOfferHref(8, { id: 'unification-4', type: 'unification', unificationId: 4, toStateId: 9 });
  assert.equal(treaty, '/simulations/8/states/9?tab=relations&panel=talks&offer=4&ministryFrom=%2Fsimulations%2F8%3Fposta%3Doffer-4');
  assert.equal(unification, '/simulations/8/states/9?tab=relations&panel=talks&unification=4&ministryFrom=%2Fsimulations%2F8%3Fposta%3Dunification-4');
  assert.equal(ministryReturnPath(new URLSearchParams(treaty.split('?')[1]), 8), '/simulations/8?posta=offer-4');
});

test('stari URL ponude vodi u isti dosije samo igraču koji vodi državu', async () => {
  const { legacyDiplomacyHref, ministryReturnPath } = await import('../../../frontend/src/utils/diplomacyNavigationUi.js');
  const query = new URLSearchParams('tab=offers&state=9&offer=4');
  const href = legacyDiplomacyHref(8, query, { ownsState: (id) => id === 9 });
  const params = new URLSearchParams(href.split('?')[1]);
  assert.deepEqual([params.get('panel'), params.get('offer')], ['talks', '4']);
  assert.equal(ministryReturnPath(params, 8), '/simulations/8/diplomacy?tab=map');
  assert.equal(legacyDiplomacyHref(8, query, { ownsState: () => false }), null);
});
