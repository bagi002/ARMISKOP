import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';

// REQ-SW-1501 (Issue #1125): kontraponuda na zahtjev republike mijenja i tražena prava, a ne samo doprinos.
const load = (file) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${file}`, import.meta.url)));
const { buildCounterTerms, readCounter } = load('utils/demandCounterUi.js');
const { buildAnswerPayload, buildDemandRows, relationChange } = load('utils/jointDemandUi.js');
const Actions = load('components/government/PendingDecisionActions.jsx').default;
const Table = load('components/government/JointDemandTable.jsx').default;
const { Simulate } = requireFrontend('react-dom/test-utils');
const h = React.createElement;
const change = (field, target) => React.act(async () => Simulate.change(field, { target }));
const field = (view, label) => view.container.querySelector(`[aria-label="${label}: NR Srbija"]`);

const zero = { armored_vehicles: 0, artillery: 0, pvo: 0, tanks: 0, helicopters: 0, aircraft: 0 };
const rights = { contributionPercent: 94, unAllowed: false, armyAllowed: false, armyLimit: null, weaponLimits: null, universityControl: 'federal', foreignAutonomy: 'none' };
const asked = { unAllowed: false, armyAllowed: true, armyLimit: null, weaponLimits: { ...zero, armored_vehicles: 13, artillery: 4 }, universityControl: 'guided' };
const demand = (payload = {}) => ({
  id: 1, kind: 'confederation_rights_demand', simulationId: 12, stateId: 30, expiresTurn: 29,
  payload: { memberId: 10, memberName: 'NR Srbija', contributionPercent: 91, currentContributionPercent: 94, rules: asked, ...payload }
});

test('polja su samo za ono što republika traži, a svako se mijenja zasebno', () => {
  const terms = buildCounterTerms(demand().payload, rights);
  assert.deepEqual([...terms.keys].sort(), ['army', 'universities', 'weapons']);
  assert.deepEqual(readCounter(terms, { armyLimit: '2000', universityControl: 'federal', percent: '92', weapons: { ...zero, armored_vehicles: '5' } }).extras, {
    contributionPercent: 92, rules: { armyAllowed: true, armyLimit: 2000, weaponLimits: { ...zero, armored_vehicles: 5 }, universityControl: 'federal' }
  });
  const withoutArmy = readCounter(terms, { armyAllowed: false }).extras.rules;
  assert.deepEqual([withoutArmy.armyAllowed, withoutArmy.weaponLimits, withoutArmy.universityControl], [false, null, 'guided']);
});

test('prazna ponuda i neispravan broj se ne šalju', () => {
  const terms = buildCounterTerms(demand().payload, rights);
  assert.match(readCounter(terms, { percent: '94', armyAllowed: false, universityControl: 'federal' }).error, /ne daje republici ništa/);
  assert.equal(readCounter(terms, { percent: '94', armyAllowed: false }).error, '');
  assert.match(readCounter(terms, { percent: '' }).error, /od 0 do 100/);
  assert.match(readCounter(terms, { armyLimit: '1.5' }).error, /Limit vojnika/);
  assert.match(readCounter(terms, { weapons: { ...zero, tanks: '-1' } }).error, /Tenkovi/);
});

test('zahtjev samo za prava: umjesto prava može se ponuditi manji doprinos', () => {
  const [row] = buildDemandRows([demand({ contributionPercent: null })], [{ decisionId: 1, rights, relation: 0, grossIncome: 1000 }]);
  const entry = { answer: 'counter', percent: '90', armyAllowed: false, universityControl: 'federal' };
  assert.deepEqual(buildAnswerPayload([row], { 1: entry }), [{ decisionId: 1, answer: 'confirm', contributionPercent: 90, rules: { armyAllowed: false, armyLimit: null, weaponLimits: null, universityControl: 'federal' } }]);
  assert.equal(relationChange(row, 'counter', entry), 4, 'četiri procentna poena manje (REQ-SW-1517)');
  assert.equal('contributionPercent' in readCounter(row.terms, {}).extras, false, 'netražen i neizmijenjen doprinos se ne šalje');
});

test('zajednička tabela otvara polja prava uz izabranu kontraponudu', async (t) => {
  const rows = buildDemandRows([demand()], [{ decisionId: 1, rights, relation: 0, grossIncome: 1000 }]);
  const patches = [];
  const view = await mount(h(Table, { rows, draft: { 1: { answer: 'counter', percent: '91' } }, disabled: false, onAnswer: (_row, patch) => patches.push(patch) }));
  t.after(() => view.unmount());
  await change(field(view, 'Dozvoli sopstvenu vojsku'), { checked: false });
  await change(field(view, 'Univerziteti'), { value: 'federal' });
  await change(field(view, 'Najviše vojnika'), { value: '3000' });
  assert.deepEqual(patches, [{ armyAllowed: false }, { universityControl: 'federal' }, { armyLimit: '3000' }]);
  assert.equal(field(view, 'Spoljni poslovi'), null);
});

test('pojedinačna depeša čita važeća prava i šalje izmijenjene uslove', async (t) => {
  const answer = holdFetch();
  const sent = [];
  const view = await mount(h(Actions, { decision: demand(), simulationId: 12, busy: false, canEdit: true, onAnswer: (...args) => sent.push(args) }));
  t.after(() => view.unmount());
  await click(findButton(view.container, 'Kontra'));
  await answer('GET', '/rights-demands', { data: { demands: [{ decisionId: 1, rights }] } });
  await change(field(view, 'Najviše vojnika'), { value: '1500' });
  await click(findButton(view.container, 'Pošalji kontru'));
  assert.equal(sent[0][0], 'confirm');
  assert.equal(sent[0][1].contributionPercent, 91);
  assert.deepEqual([sent[0][1].rules.armyLimit, sent[0][1].rules.universityControl], [1500, 'guided']);
});
