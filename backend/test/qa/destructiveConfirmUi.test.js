import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1198 (#571): otkaz ugovora i brisanje države koriste potvrdu igre, ne potvrdu pregledača.
const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const { ConfirmProvider } = loadFrontendModule(src('components/ui/ConfirmProvider.jsx'));
const { default: useContractActions } = loadFrontendModule(src('hooks/useContractActions.js'));
const { default: useStateEditor } = loadFrontendModule(src('hooks/useStateEditor.js'));
const { default: ContractActions } = loadFrontendModule(src('components/procurement/ContractActions.jsx'));
const h = React.createElement;
const CONTRACT = {
  id: 7, installments: [],
  batches: [{ status: 'delivered', quantity: 5, unitPrice: 1000 }, { status: 'pending', quantity: 10, unitPrice: 20000 }, { status: 'ready', quantity: 2, unitPrice: 50000 }]
};

function ContractHost({ view }) {
  const actions = useContractActions('3', async () => {});
  view.actions = actions;
  return h('div', null, h(ContractActions, { contract: CONTRACT, isBusy: actions.isBusy, onPrepay() {}, onAnnex() {}, onCancel: actions.cancel }),
    actions.error ? h('p', { role: 'alert' }, actions.error) : null);
}

async function setup(t, host) {
  globalThis.confirm = () => { throw new Error('potvrda pregledača se ne koristi'); };
  t.after(() => { delete globalThis.confirm; });
  const answer = holdFetch();
  const requests = [];
  const held = globalThis.fetch;
  globalThis.fetch = (url, options = {}) => { requests.push(`${options.method ?? 'GET'} ${new URL(url, 'http://igra').pathname}`); return held(url, options); };
  const box = {};
  const view = await mount(h(ConfirmProvider, null, h(host, { view: box })));
  t.after(() => view.unmount());
  const dialog = () => globalThis.document.body.querySelector('[role="dialog"]');
  return { answer, requests, view, box, dialog };
}

test('otkaz ugovora: potvrda igre sa posljedicom i naknadom; Odustani ne šalje i vraća fokus', async (t) => {
  const { requests, view, dialog } = await setup(t, ContractHost);
  const button = findButton(view.container, 'Otkazi ostatak') ?? findButton(view.container, 'Otkaži ostatak');
  await click(button);
  assert.match(dialog().textContent, /Otkazati ostatak ugovora #7\?/);
  assert.match(dialog().textContent, /Nepredate serije \(2, ukupno 12 kom\.\)/);
  // 10% od 10 × 20.000 + 2 × 50.000 = 30.000 EUR, isti izračun kao ranije.
  assert.match(dialog().textContent, /oko 30\.000 EUR/);
  assert.match(dialog().getAttribute('class'), /tone-red/);
  await click(findButton(dialog(), 'Odustani'));
  assert.equal(dialog(), null);
  assert.deepEqual(requests, []);
  assert.ok(globalThis.document.activeElement === button, 'fokus se vraća na dugme otkaza');
});

test('otkaz ugovora: potvrda šalje jedan zahtjev, dugmad su zauzeta, greška se prikazuje', async (t) => {
  const { answer, requests, view, dialog } = await setup(t, ContractHost);
  await click(findButton(view.container, 'Otkazi ostatak') ?? findButton(view.container, 'Otkaži ostatak'));
  await click(findButton(dialog(), 'Otkaži ostatak'));
  assert.deepEqual(requests, ['POST /api/simulations/3/contracts/7/cancel']);
  assert.ok(view.container.querySelectorAll('button').every((button) => button.hasAttribute('disabled')), 'radnja je u toku');
  await answer('POST', '/contracts/7/cancel', { message: 'Ugovor je već završen.' }, 409);
  assert.match(view.container.textContent, /Ugovor je već završen\./);
});

function StateHost({ view }) {
  const editor = useStateEditor('5', '2', () => {});
  view.editor = editor;
  return h('div', null,
    h('button', { type: 'button', onClick: editor.open }, 'Uredi'),
    editor.editedState ? h('button', { type: 'button', disabled: editor.isDeleting, onClick: editor.remove }, editor.isDeleting ? 'Brisanje...' : 'Obriši') : null,
    editor.error ? h('p', { role: 'alert' }, editor.error) : null);
}

test('brisanje države: potvrda igre, Odustani ne šalje, potvrda pokazuje rad i grešku', async (t) => {
  const { answer, requests, view, dialog } = await setup(t, StateHost);
  await click(findButton(view.container, 'Uredi'));
  await answer('GET', '/simulations/5', { data: { id: 5, states: [{ id: 2, name: 'Alfa' }], stateBudgetTransfers: [] } });
  requests.length = 0;
  await click(findButton(view.container, 'Obriši'));
  assert.match(dialog().textContent, /Obrisati državu „Alfa“\?/);
  assert.match(dialog().textContent, /nema vojske i nema teritorije/);
  await click(findButton(dialog(), 'Odustani'));
  assert.deepEqual(requests, []);
  await click(findButton(view.container, 'Obriši'));
  await click(findButton(dialog(), 'Obriši državu'));
  assert.deepEqual(requests, ['DELETE /api/simulations/5/states/2']);
  assert.match(view.container.textContent, /Brisanje\.\.\./);
  await answer('DELETE', '/states/2', { message: 'Država ima vojsku.' }, 400);
  assert.match(view.container.textContent, /Država ima vojsku\./);
});
