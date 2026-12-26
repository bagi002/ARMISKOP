import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Issue #813 (REQ-SW-1330): na rasporedu vojske brojevi ima / planirano ostaju unutar hover okvira.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const ArmyNodeCategoryCounts = load('components/ArmyNodeCategoryCounts.jsx').default;
const h = React.createElement;
const css = readFileSync(new URL('../../../frontend/src/styles/simulation-army-nodes.css', import.meta.url), 'utf8');

test('hover kategorija pokazuje ima i planirano, a okvir ne siječe brojeve', async (t) => {
  const view = await mount(h(ArmyNodeCategoryCounts, {
    nodeKey: '22',
    node: { smallArmsCount: 12400, categoryPoints: { small_arms: 5952 } },
    incoming: { smallArmsCount: 2800 }
  }));
  t.after(() => view.unmount());

  const rifle = [...view.container.querySelectorAll('.armyv3-node-category')]
    .find((cell) => cell.getAttribute('title')?.startsWith('Puške'));
  assert.ok(rifle, 'ćelija pušaka');
  assert.match(rifle.textContent, /12\.400/);
  assert.match(rifle.textContent, /15\.200/);
  assert.match(rifle.getAttribute('title'), /planirano 15\.200/);

  const popup = css.slice(css.indexOf('.armyv3-node-categories {'));
  assert.match(popup, /width:\s*280px/);
  assert.match(popup, /grid-template-columns:\s*repeat\(2,/);
  const strong = css.slice(css.indexOf('.armyv3-node-categories strong {'));
  assert.match(strong.slice(0, 180), /white-space:\s*normal/);
  assert.doesNotMatch(strong.slice(0, 180), /white-space:\s*nowrap/);
});
