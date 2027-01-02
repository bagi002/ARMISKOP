import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Issue #1181 (REQ-SW-1638): razvojne kompanije na kartici Privreda.
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const CityEconomyTab = load('components/city/CityEconomyTab.jsx').default;
const h = React.createElement;

const company = {
  id: 1, name: 'Projektni biro Iskra', typeKey: 'design_bureau', typeLabel: 'Projektni biro', profession: 'construction',
  level: 1, xp: 0, seats: 5, filledSeats: 1, income: 570, xpPointCost: 300, xpDecay: 0, xpIntoLevel: 0, xpForNextLevel: 100,
  xpToNextLevel: 100, progressPercent: 0, dropsNextTurn: false,
  engineers: [{ id: 3, firstName: 'Ana', lastName: 'Anić', level: 3, profession: 'construction', skill: 'development' }]
};

test('razvojna kompanija ima detalj sa mjestima i prihodom, bez radnje nad inženjerom', async (t) => {
  const props = {
    city: { id: 9, factories: [], developmentCompanies: [company], unemployed: 0, jobCapacity: 0, employed: 0, factoryXpDecay: 0 },
    costs: { factoryBuildCost: 60000, maxFactoryXpPerAction: 1000 }, fund: { amount: 500000, label: 'Budžet: Industrija' },
    developmentFund: { amount: 500000, label: 'Budžet: Industrija' }, developmentOptions: { canOpen: true, hasUniversity: true, types: [] },
    selectedId: 'dev-1', onSelect() {}
  };
  const view = await mount(h(CityEconomyTab, props));
  t.after(() => view.unmount());
  const text = view.container.textContent;
  ['Projektni biro Iskra', '1 / 5', 'Ana Anić', 'struka: gradnja', 'Razvojna kompanija', 'Kako rade razvojne kompanije']
    .forEach((expected) => assert.ok(text.includes(expected), `nedostaje "${expected}"`));
  assert.doesNotMatch(text, /Rasporedi|Premjesti/);
});
