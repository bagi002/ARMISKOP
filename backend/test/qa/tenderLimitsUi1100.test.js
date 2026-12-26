import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, assertSameNode, holdFetch, loadFrontendModule, mount, requireFrontend } from '../helpers/frontendDomHarness.js';
import { validateTenderForm } from '../../../frontend/src/utils/marketFormValidation.js';
import { buildLimitRows, describeDemand, describeOverLimit, formatLimit } from '../../../frontend/src/utils/tenderLimitsUi.js';

// #1100 (REQ-SW-1487): obrazac tendera jasno pokazuje najviše moguće vrijednosti i ne šalje nemoguć uslov.
const source = (rel) => fileURLToPath(new URL(`../../../frontend/src/${rel}`, import.meta.url));
const { Simulate } = requireFrontend('react-dom/test-utils');
const TenderForm = loadFrontendModule(source('components/procurement/TenderForm.jsx')).default;
const TenderBidTable = loadFrontendModule(source('components/procurement/TenderBidTable.jsx')).default;
const h = React.createElement;

const rifle = { name: 'AKM', companyName: 'Orion', attack: 0.68, defense: 0.45, health: 0.98, points: 0.44 };
const LIMITS = { small_arms: {
  models: [rifle], best: rifle,
  reach: { companyName: 'Vektor', attack: 1.28, defense: 0.85, health: 1.74, points: 0.82, designs: [
    { attack: 1.28, defense: 0.85, health: 1.74, points: 0.82 }, { attack: 1.5, defense: 0.75, health: 1.6, points: 0.8 }
  ] }
} };
const EMPTY = { category: 'small_arms', quantity: '10', deadlineInTurns: '', minAttack: '', minDefense: '', minHealth: '', minPoints: '' };

async function openForm(submitted = []) {
  const respond = holdFetch();
  const view = await mount(h(TenderForm, {
    simulationId: 9, armies: [{ id: 11, stateId: 1, name: 'Prva armija' }], buyerStateId: 1, initialArmyId: '11', initialCategory: 'small_arms',
    onSubmit: async (payload) => submitted.push(payload), onCancel() {}
  }));
  const type = async (index, value) => {
    const input = view.container.querySelector('.ks-tender-minimums').querySelectorAll('input')[index];
    await React.act(async () => Simulate.change(input, { target: { value } }));
  };
  const submit = () => React.act(async () => Simulate.submit(view.container.querySelector('form')));
  return { view, type, submit, text: () => view.container.textContent, answer: () => respond('GET', '/tenders/limits', { data: LIMITS }) };
}

test('apsolutni maksimum i granica se vide odmah, a stanje na tržištu stiže sa servera', async (t) => {
  const { view, text, answer } = await openForm();
  t.after(() => view.unmount());
  assertSameNode(view.container.querySelector('details'), null);
  assert.match(text(), /Najviše moguće u igri.*2,16.*1,44.*2,88.*1,39/);
  assert.match(text(), /Granica bez doplate.*1,8.*1,2.*2,4.*1,16/);
  assert.match(text(), /Min\. poeni po jediniciOpciono, najviše 1,39\./);
  assert.doesNotMatch(text(), /AKM/);
  await answer();
  assert.match(text(), /Kompanije sada mogu razvitiVektor · uravnotežen model.*0,82/);
  assert.match(text(), /Najjači model na tržištuAKM · Orion.*0,44/);
});

test('nemoguć uslov se označi dok se kuca i ne šalje se, a moguć prolazi', async (t) => {
  const submitted = [];
  const { view, type, submit, text, answer } = await openForm(submitted);
  t.after(() => view.unmount());
  await answer();
  await type(3, '1.5');
  assert.match(text(), /Nemoguć uslov: poeni po jedinici/);
  await submit();
  assert.deepEqual(submitted, []);
  assert.match(text(), /Najviše 1,39 za ovu kategoriju\./);
  await type(3, '1.39');
  assert.doesNotMatch(text(), /Nemoguć uslov|Najviše 1,39 za ovu/);
  await submit();
  assert.equal(submitted[0].minPoints, 1.39);
});

test('poruka razlikuje model preko granice, iznad znanja firmi, poseban i gotov model', () => {
  const say = (criteria, limits = LIMITS.small_arms) => describeDemand({ ...EMPTY, ...criteria }, limits)?.text ?? null;
  assert.equal(say({}), null);
  assert.equal(say({ minPoints: '0.4' }), null, 'AKM već ispunjava uslov');
  assert.match(say({ minAttack: '1.4' }), /Kompanija ga može razviti/, 'dovoljan je model okrenut napadu');
  assert.match(say({ minPoints: '1.1' }), /sada ne mogu razviti/);
  const strong = { ...LIMITS.small_arms, reach: { ...LIMITS.small_arms.reach, designs: [{ attack: 2.1, defense: 1.4, health: 2.8, points: 1.35 }] } };
  assert.match(say({ minAttack: '2' }, strong), /Preko granice: napad/);
  assert.match(say({ minAttack: '2' }, null), /Preko granice: napad/, 'granica se zna i bez servera');
});

test('provjera forme prati kategoriju i prikaz se zaokružuje naniže', () => {
  const errors = (form) => Object.keys(validateTenderForm({ ...EMPTY, ...form }, { armyId: '1' }));
  assert.deepEqual(errors({ minPoints: '1.5', minAttack: '3' }), ['minAttack', 'minPoints']);
  assert.deepEqual(errors({ category: 'tanks', minPoints: '100', minAttack: '132' }), []);
  assert.deepEqual(errors({ category: 'tanks', minAttack: '133' }), ['minAttack']);
  assert.equal(formatLimit(1.3999), '1,39');
  assert.equal(buildLimitRows('small_arms').length, 2);
});

test('ponuda za poseban model kaže koliko je preko granice i koliko je izrada skuplja', async (t) => {
  const details = { mode: 'special', overLimitShare: 0.2, overLimitSurcharge: 0.44 };
  const bid = { id: 1, companyName: 'Vektor', kind: 'development', status: 'offered', attack: 2, defense: 1.44, health: 2.54, points: 1.3, unitPrice: 705, totalValue: 423000, advanceAmount: 102494, advanceShare: 0.24, firstDeliveryTurn: 7, lastDeliveryTurn: 10, score: 0.98, details };
  const view = await mount(h(TenderBidTable, { tender: { id: 1, status: 'open', createdTurn: 0, bids: [bid] }, busyKey: '', onAward() {} }));
  t.after(() => view.unmount());
  assert.match(view.container.textContent, /Poseban model.*Do 20 % preko granice · izrada 44 % skuplja/);
  assert.equal(describeOverLimit({ overLimitShare: 0 }), '');
});
