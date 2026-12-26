import assert from 'node:assert/strict';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Issue #896 (REQ-SW-1386): ponuda i kontraponuda jedna pored druge, rok gore, razlika dok igrač upisuje.
const h = React.createElement;
const at = (path) => new URL(`../../../frontend/src/${path}`, import.meta.url).pathname;
const { buildNegotiationDiff, describeOfferDeadline, describePayments } = loadFrontendModule(at('utils/negotiationDiffUi.js'));
const { formatTurn } = loadFrontendModule(at('utils/procurementUi.js'));
const NegotiationPanel = loadFrontendModule(at('components/procurement/NegotiationPanel.jsx')).default;
const { ConfirmProvider } = loadFrontendModule(at('components/ui/index.js'));

const timeline = { turn: 10, year: 1951, month: 10 };
const batch = (seq, dueTurn, quantity, atSigning = false) => ({ seq, dueTurn, quantity, atSigning, fromStock: atSigning, unitPrice: 100, marketAdjustment: 0, termsAdjustment: 0, termParts: [] });
const variant = {
  id: 'v1', key: 'mixed_standard', label: 'Sa stanja + serije', reason: 'Razlog', quantity: 10, requestedQuantity: 10, requestedDeliveryTurn: null,
  advanceShare: 0.5, totalValue: 1000, payNow: 700, firstDeliveryTurn: 10, lastDeliveryTurn: 12,
  batches: [batch(1, 10, 4, true), batch(2, 12, 6)],
  payments: [{ dueTurn: 10, amount: 700, kind: 'signing' }, { dueTurn: 12, amount: 300, kind: 'installment' }]
};
const second = { ...variant, id: 'v2', label: 'Sve odmah sa stanja', quantity: 4, totalValue: 400, payNow: 400, lastDeliveryTurn: 10, batches: [batch(1, 10, 4, true)], payments: [{ dueTurn: 10, amount: 400, kind: 'signing' }] };
const negotiation = {
  id: 7, companyId: 1, companyName: 'Orion', productName: 'M-1', stateId: 3, stateName: 'Srbija', armyId: 5, quantity: 10, desired: {}, status: 'offered',
  round: 2, offerVersion: 2, discount: 0, variants: [variant, second], message: 'Nudimo.', origin: 'gm', createdTurn: 10, expiresTurn: 11, contractId: null, lastCounter: null
};
const diff = (parameter, value, extra = {}) => Object.fromEntries(
  buildNegotiationDiff({ negotiation: { ...negotiation, ...extra }, variant, parameter, value, timeline }).map((row) => [row.key, row])
);

test('datumi su udaljenost pa mjesec riječima', () => {
  assert.equal(formatTurn(12, timeline), 'za 2 poteza (april 1952)');
  assert.equal(formatTurn(10, timeline), 'ovaj potez (oktobar 1951)');
  assert.equal(formatTurn(9, timeline), 'prošli potez (jul 1951)');
});

test('razlika u cijeni i roku prati upisanu kontraponudu', () => {
  const same = diff('quantity', 10);
  assert.ok(Object.values(same).every((row) => row.diff === 'isto' && !row.changed), JSON.stringify(same));
  const more = diff('quantity', '20');
  assert.match(more.total.diff, /^\+1\.000/);
  assert.equal(more.quantity.diff, '+10 kom');
  const cheaper = diff('requestedDiscount', '10');
  assert.match(cheaper.total.diff, /^−100/);
  assert.equal(cheaper.unit.tone, 'good');
  assert.equal(cheaper.discount.tone, 'good');
  const sooner = diff('deliveryByTurn', 11);
  assert.equal(sooner.deadline.diff, '1 potez ranije');
  assert.equal(sooner.total.diff, 'isto');
  const advance = diff('advanceShare', '100');
  assert.match(advance.payNow.diff, /^\+300/);
  assert.equal(advance.payNow.tone, 'bad');
  assert.equal(diff('scheduleKind', 'all_at_once').schedule.diff, 'jedan termin');
});

test('prazno polje ne pravi NaN, a ranije traženi uslovi ostaju u poređenju', () => {
  for (const parameter of ['quantity', 'advanceShare', 'requestedDiscount', 'deliveryByTurn']) {
    assert.doesNotMatch(JSON.stringify(diff(parameter, '')), /NaN|Infinity/, parameter);
  }
  assert.equal(diff('quantity', 10, { desired: { deliveryByTurn: 11 } }).deadline.diff, '1 potez ranije');
});

test('rok ponude: tekući potez, sljedeći i istekla', () => {
  assert.deepEqual(describeOfferDeadline(10, timeline), { text: 'Ističe na kraju ovog poteza', urgent: true });
  assert.match(describeOfferDeadline(11, timeline).text, /na kraju sljedećeg poteza \(januar 1952\)/);
  assert.match(describeOfferDeadline(9, timeline).text, /istekla/);
});

test('plaćanja: pri potpisu, rata po roku, a plaćena rata nosi plaćeno', () => {
  assert.deepEqual(describePayments({ payments: variant.payments, timeline }).map((entry) => entry.when), ['pri potpisu', 'za 2 poteza (april 1952)']);
  assert.deepEqual(describePayments({ payments: variant.payments, isSigned: true, installments: [{ seq: 1, status: 'paid' }], timeline }).map((entry) => entry.when),
    ['plaćeno pri potpisu', 'plaćeno']);
});

test('pregovor: ponuda i kontraponuda, krug, izbor varijante, potpis izabrane varijante i slanje', async () => {
  const calls = [];
  const props = { negotiation, timeline, armies: [], isBusy: false, onSign: (entry) => calls.push(entry.id), onCounter: (payload) => calls.push(payload), onCancel: () => {}, simulationId: 1 };
  const view = await mount(h(ConfirmProvider, null, h(NegotiationPanel, props)));
  const text = view.container.textContent;
  assert.match(text, /Ističe na kraju sljedećeg poteza[\s\S]*Krug 2 od 3[\s\S]*Izaberi varijantu[\s\S]*Moja kontraponuda[\s\S]*Razlika/);
  assert.ok(findButton(view.container, 'Odustani od pregovora'));
  await click(findButton(view.container, 'Sve odmah sa stanja'));
  await click(findButton(view.container, 'Potpiši ovu varijantu'));
  await click(findButton(view.container, 'Pošalji kontraponudu'));
  assert.equal(calls[0], 'v2');
  view.unmount?.();
});

test('zatvoren pregovor nema kontraponudu ni potpis, a ponuda ostaje', async () => {
  const view = await mount(h(ConfirmProvider, null, h(NegotiationPanel, { negotiation: { ...negotiation, status: 'expired' }, timeline, armies: [], simulationId: 1 })));
  assert.match(view.container.textContent, /Orion · Srbija traži 10 kom[\s\S]*Ponuda kompanije/);
  assert.doesNotMatch(view.container.textContent, /Moja kontraponuda|Potpiši ovu varijantu|Krug 2/);
  view.unmount?.();
});
