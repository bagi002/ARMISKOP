import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Issue #761 (REQ-SW-1332): artiljerija i avioni iste kategorije nemaju svi istu siluetu.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const WeaponCategoryArt = load('components/market/WeaponCategoryArt.jsx').default;
const h = React.createElement;

function silhouette(node) {
  const own = `${node.tagName}:${node.getAttribute('d') ?? ''}:${node.getAttribute('x') ?? ''}`;
  return [own, ...node.childNodes.map(silhouette)].join('|');
}

async function artMarkup(category, seed) {
  const view = await mount(h(WeaponCategoryArt, { category, seed }));
  const svg = view.container.querySelector('svg');
  const markup = silhouette(svg);
  const variant = svg.getAttribute('data-art-variant');
  await view.unmount();
  return { markup, variant };
}

test('ista kategorija dobija različite siluete, a isti artikl uvijek istu', async () => {
  const first = await artMarkup('artillery', 1);
  const second = await artMarkup('artillery', 2);
  const again = await artMarkup('artillery', 1);
  const planeA = await artMarkup('aircraft', 3);
  const planeB = await artMarkup('aircraft', 4);

  assert.equal(first.variant, '1');
  assert.equal(second.variant, '2');
  assert.notEqual(first.markup, second.markup);
  assert.equal(first.markup, again.markup);
  assert.notEqual(planeA.markup, planeB.markup);
  assert.equal((await artMarkup('artillery')).variant, '0');
});

test('svih sedam kategorija ima tri različite slojevite siluete (REQ-SW-1340)', async () => {
  const categories = ['small_arms', 'tanks', 'armored_vehicles', 'artillery', 'pvo', 'helicopters', 'aircraft'];
  for (const category of categories) {
    const variants = [];
    for (const seed of [0, 1, 2]) variants.push(await artMarkup(category, seed));
    assert.equal(new Set(variants.map((entry) => entry.markup)).size, 3, category);
    const view = await mount(h(WeaponCategoryArt, { category, seed: 0 }));
    assert.ok(view.container.querySelector('.wa-light'), `${category}: wa-light`);
    assert.ok(view.container.querySelector('.wa-shade'), `${category}: wa-shade`);
    await view.unmount();
  }
});

test('preliv svake siluete ima svoj id, a sve kategorije koriste poznate klase (REQ-SW-1464)', async () => {
  const view = await mount(h('div', null, h(WeaponCategoryArt, { category: 'tanks', seed: 0 }), h(WeaponCategoryArt, { category: 'pvo', seed: 1 })));
  const ids = view.container.querySelectorAll('linearGradient').map((node) => node.getAttribute('id'));
  assert.equal(ids.length, 4);
  assert.equal(new Set(ids).size, 4);
  assert.ok(ids.every((id) => /^[a-zA-Z0-9]+$/.test(id)), ids.join());
  await view.unmount();
});
