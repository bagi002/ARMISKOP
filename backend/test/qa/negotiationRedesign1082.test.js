import assert from 'node:assert/strict';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Issue #1082 (REQ-SW-1463): zahtjev i pregovor prvo pokazuju ono o čemu se odlučuje, a ostalo se otvara.
const h = React.createElement;
const at = (path) => new URL(`../../../frontend/src/${path}`, import.meta.url).pathname;
const { buildNegotiationDiff } = loadFrontendModule(at('utils/negotiationDiffUi.js'));
const ContractRequestForm = loadFrontendModule(at('components/procurement/ContractRequestForm.jsx')).default;
const NegotiationDifference = loadFrontendModule(at('components/procurement/NegotiationDifference.jsx')).default;
const NegotiationOffer = loadFrontendModule(at('components/procurement/NegotiationOffer.jsx')).default;

const timeline = { turn: 10, year: 1951, month: 10 };
// Roba sa stanja je jeftinija od serije: prosjek (120) nije cijena nijedne serije.
const variant = {
  id: 'v1', label: 'Sa stanja + serije', reason: 'Razlog', quantity: 10, requestedQuantity: 10, advanceShare: 0.5,
  totalValue: 1200, payNow: 800, firstDeliveryTurn: 10, lastDeliveryTurn: 12,
  batches: [
    { seq: 1, dueTurn: 10, quantity: 5, atSigning: true, fromStock: true, unitPrice: 80, marketAdjustment: 0, termsAdjustment: 0, termParts: [] },
    { seq: 2, dueTurn: 12, quantity: 5, atSigning: false, fromStock: false, unitPrice: 160, marketAdjustment: 0, termsAdjustment: 0, termParts: [] }
  ],
  payments: [{ dueTurn: 10, amount: 800, kind: 'signing' }, { dueTurn: 12, amount: 400, kind: 'installment' }]
};
const negotiation = { id: 7, stateId: 3, quantity: 10, desired: {}, discount: 0, round: 1, variants: [variant] };
const offer = { id: 4, name: 'M-1', companyName: 'Orion', category: 'tanks', freeStock: 16, stockPrice: 100, price: 120, canProduce: true, maxOrderQuantity: 90, leadTurns: 3 };

const mountRequest = (props = {}) => mount(h(ContractRequestForm, {
  offer, buyerStateId: 3, armies: [{ id: 5, stateId: 3, name: 'Prva vojska' }], initialArmyId: '5', timeline, isBusy: false, buyerBudget: 1000, onSubmit: () => {}, ...props
}));

test('neizmijenjeni uslovi nemaju razliku ni kada serije imaju različite cijene', () => {
  const rows = buildNegotiationDiff({ negotiation, variant, parameter: 'quantity', value: 10, timeline });
  assert.ok(rows.every((row) => !row.changed && row.diff === 'isto'), JSON.stringify(rows));
  const payNow = (parameter, value) => buildNegotiationDiff({ negotiation, variant, parameter, value, timeline }).find((row) => row.key === 'payNow');
  assert.match(payNow('advanceShare', 100).diff, /^\+/);
  assert.match(payNow('advanceShare', 0).diff, /^−/);
});

test('razlika pokazuje samo promjene, a „Svi uslovi“ cijelu tabelu', async () => {
  const cheaper = await mount(h(NegotiationDifference, { negotiation, variant, parameter: 'requestedDiscount', value: '10', timeline }));
  assert.match(cheaper.container.textContent, /Popust/);
  assert.doesNotMatch(cheaper.container.textContent, /Količina|Posljednja isporuka/);
  await click(findButton(cheaper.container, 'Svi uslovi'));
  assert.match(cheaper.container.textContent, /Posljednja isporuka[\s\S]*Količina/);
  await cheaper.unmount();
  const same = await mount(h(NegotiationDifference, { negotiation, variant, parameter: 'quantity', value: 10, timeline }));
  assert.match(same.container.textContent, /Tražiš isto što piše u ponudi/);
  await same.unmount();
});

test('jedina varijanta nije dugme, a serije i plaćanja su sklopljeni', async () => {
  const view = await mount(h(NegotiationOffer, { negotiation: { ...negotiation, status: 'offered' }, variant, timeline, isOpen: true, onSelect: () => {}, onSign: () => {} }));
  assert.equal(findButton(view.container, 'Sa stanja + serije') ?? null, null);
  const details = view.container.querySelector('details');
  assert.match(details.textContent, /Serije i plaćanja/);
  assert.ok(!details.open);
  await view.unmount();
});

test('zahtjev: prečice upisuju količinu, a iznos prati izbor', async () => {
  const sent = [];
  const view = await mountRequest({ onSubmit: (payload) => sent.push(payload) });
  await click(findButton(view.container, 'Sve sa stanja (16)'));
  assert.match(view.container.querySelector('.procurement-estimate').textContent, /1\.600 EUR/);
  await click(findButton(view.container, 'Najviše (90)'));
  assert.match(view.container.querySelector('.procurement-estimate').textContent, /10\.800 EUR/);
  await React.act(async () => {
    view.container.querySelector('form').dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
  });
  assert.equal(sent[0].quantity, 90);
  assert.deepEqual(sent[0].desired, {});
  await view.unmount();
});

test('zahtjev: ista granica ne pravi dvije prečice, a prazan lager nijednu', async () => {
  const same = await mountRequest({ offer: { ...offer, maxOrderQuantity: 16 } });
  assert.ok(findButton(same.container, 'Sve sa stanja (16)'));
  assert.doesNotMatch(same.container.textContent, /Najviše/);
  await same.unmount();
  const empty = await mountRequest({ offer: { ...offer, freeStock: 0 } });
  assert.doesNotMatch(empty.container.textContent, /Sve sa stanja/);
  await empty.unmount();
});
