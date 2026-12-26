import assert from 'node:assert/strict';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// #366: nema "Naruci za ovaj cvor"; jedinica ima "Prebaci iz Rezerve".
const ArmyNodeActions = loadFrontendModule(new URL('../../../frontend/src/components/army/node/ArmyNodeActions.jsx', import.meta.url).pathname).default;

const stack = { id: 1, name: 'T-72', category: 'tanks', quantity: 5, groupId: 1 };
function render(node, reserveStacks, extra = {}) {
  const commandCenter = { childGroups: [], index: { groups: [] }, selectedNode: node, simulationId: 1, reserveStacks };
  return renderInRouter(React.createElement(ArmyNodeActions, { commandCenter, onTransferFromReserve: () => {}, onEditGroup: () => {}, ...extra }));
}

test('jedinica ima dugme Prebaci iz Rezerve, a nema narucivanja za cvor', () => {
  const html = render({ id: 7, type: 'unit', isDefault: false, name: 'Brigada' }, [stack]);
  assert.match(html, /Prebaci iz Rezerve/);
  assert.doesNotMatch(html, /Naruci za ovaj cvor/);
});

test('holding i Rezerva nemaju dugme za prebacivanje ni narucivanje', () => {
  for (const node of [{ id: 8, type: 'holding', name: 'Korpus' }, { id: 1, type: 'unit', isDefault: true, name: 'Rezerva' }]) {
    const html = render(node, [stack]);
    assert.doesNotMatch(html, /Prebaci iz Rezerve|Naruci za ovaj cvor/);
  }
});

test('prazna Rezerva onemogucava dugme', () => {
  const html = render({ id: 7, type: 'unit', isDefault: false, name: 'Brigada' }, []);
  assert.match(html, /disabled/);
});
