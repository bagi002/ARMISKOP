import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { React, holdFetch, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { renderInRouter } from '../helpers/frontendRenderHarness.js';
import { assertLinkedTabs } from '../helpers/tabPanelAssertions.js';
import { all, buildWarScenario, createStandardBattle, getBattleDetailRecord, getWarDetailRecord, removeTemporaryDatabase, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';

// Issue #564 (REQ-SW-571): kartice rata, bitke i Sunarodnika imaju povezane panele; filteri nisu kartice.
// Kartice vojske provjerava armyScreensRender.test.js nad stvarnom vojskom.
test.after(removeTemporaryDatabase);
const load = (rel) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${rel}`, import.meta.url)));
const component = (rel) => load(`components/${rel}`).default;
const { ConfirmProvider, ToastProvider } = load('components/ui/index.js');
const h = React.createElement;
const noop = () => {};
globalThis.requestAnimationFrame ??= () => 0;
globalThis.cancelAnimationFrame ??= noop;

test('kartice rata i bitke: veza kartice i panela u svakom prikazu', async () => {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  await createStandardBattle(scenario);
  const war = await getWarDetailRecord(scenario.simulationId, scenario.warId);
  const actions = new Proxy({}, { get: () => noop });
  for (const activeTab of ['overview', 'battles', 'peace', 'timeline']) {
    assertLinkedTabs(renderInRouter(h(component('SimulationWarDetailView.jsx'), {
      detail: war, activeTab, modal: { name: null, error: '' }, isSaving: false, actions, negotiations: null
    })));
  }
  const [{ id }] = await all('SELECT id FROM simulation_battles ORDER BY id DESC LIMIT 1');
  const battle = await getBattleDetailRecord(scenario.simulationId, scenario.warId, id);
  for (const activeTab of ['overview', 'forces']) {
    assertLinkedTabs(renderInRouter(h(component('SimulationBattleDetailView.jsx'), {
      detail: battle, activeTab, withdrawalSide: null, actionError: '', isSaving: false, actions
    })));
  }
});

test('filteri UN-a i način nabavke su filteri, ne kartice', async () => {
  const army = { id: 5, stateId: 2, name: 'Prva armija', groups: [] };
  const screens = {
    'Filter hronologije': h(component('UnTimeline.jsx'), { unOrganization: {} }),
    'Filter članica': h(component('UnComplianceTab.jsx'), { unOrganization: { complianceBoard: [{ stateId: 1, stateName: 'Alfa', violationCount: 0, limits: [] }] } }),
    'Način nabavke': h(component('ArmyWeaponStackModal.jsx'), {
      isOpen: true, initialDraft: { groupId: 1, productId: '', quantity: '1' }, simulation: { id: 1, states: [{ id: 2, name: 'Alfa', budget: 0 }], armies: [army] },
      army, groups: [], onClose: noop, onSubmit: noop
    })
  };
  for (const [label, element] of Object.entries(screens)) {
    holdFetch();
    const view = await mount(h(ToastProvider, null, h(ConfirmProvider, null, element)));
    // Modal je portal, pa se traži u cijelom dokumentu.
    const group = document.body.querySelector(`[aria-label="${label}"]`);
    assert.equal(group?.getAttribute('role'), 'group', label);
    assert.equal(group.querySelectorAll('[aria-pressed="true"]').length, 1, label);
    assert.equal(document.body.querySelectorAll('[role="tab"], [role="tablist"]').length, 0, label);
    await view.unmount();
  }
});
