import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import {
  createConfederation,
  createSimulation,
  createState,
  removeTemporaryDatabase,
  run
} from '../helpers/warBattleTestHarness.js';
import { React, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

const { effectiveTerritoryKm2Sql, resolveEffectiveTerritoryKm2 } = await import('../../src/models/stateTerritoryModel.js');
const { findSimulationById } = await import('../../src/repositories/simulationReadRepository.js');
const { findEconomyState } = await import('../../src/repositories/simulationEconomyReadRepository.js');
const { getSimulationStateRecord } = await import('../../src/services/simulationStateEconomyService.js');
const { getSimulationUnSnapshot } = await import('../../src/repositories/simulationUnReadRepository.js');
const { loadUnMemberMetricsForState } = await import('../../src/repositories/simulationUnMemberMetricsRepository.js');

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const StateTerritoryCard = load('components/state/overview/StateTerritoryCard.jsx').default;
const StateFacts = load('components/state/development/StateFacts.jsx').default;
const StateTerritoryDesk = load('components/state/StateTerritoryDesk.jsx').default;
const UnMemberCard = load('components/UnMemberCard.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const h = React.createElement;

async function buildScenario() {
  const simulationId = await createSimulation('Test KF Teritorija');
  const memberA = await createState(simulationId, 'Republika A', 150000);
  const memberB = await createState(simulationId, 'Republika B', 100200);
  const absorbedMember = await createState(simulationId, 'Apsorbovana članica', 55000);
  await run('UPDATE simulation_states SET absorbed_into_state_id = ? WHERE id = ?;', [memberA, absorbedMember]);
  const confedId = await createConfederation(simulationId, 'Velika Konfederacija', [memberA, memberB, absorbedMember]);
  const emptyConfedId = await createConfederation(simulationId, 'Prazna Konfederacija', []);
  const ordinaryId = await createState(simulationId, 'Obična Država', 75000);

  for (const stateId of [confedId, emptyConfedId, ordinaryId]) {
    await run(
      'INSERT INTO simulation_un_memberships (simulation_id, state_id, joined_year, joined_month) VALUES (?, ?, 1950, 1);',
      [simulationId, stateId]
    );
  }
  return { simulationId, memberA, memberB, absorbedMember, confedId, emptyConfedId, ordinaryId };
}

async function mountWithMultiplayer(t, simulationId, playerStateIds, element, path) {
  const before = globalThis.fetch;
  localStorage.setItem(`armiskop.multiplayer.seat.${simulationId}`, '1');
  const payload = {
    id: simulationId,
    mode: 'multiplayer',
    name: 'Test KF',
    players: [{ id: 1, name: 'Ana' }],
    states: playerStateIds.map((id) => ({ id, playerId: 1, name: `Država ${id}` }))
  };
  globalThis.fetch = async () => new Response(JSON.stringify({ data: payload }));
  const view = await mount(h(MultiplayerProvider, { simulationId }, element), { path });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem(`armiskop.multiplayer.seat.${simulationId}`);
    globalThis.fetch = before;
  });
  return view;
}

test('resolveEffectiveTerritoryKm2 sabira članice za konfederaciju i ne dira obične države', () => {
  assert.equal(resolveEffectiveTerritoryKm2(null, []), 0);
  assert.equal(resolveEffectiveTerritoryKm2({ isConfederation: false, territoryKm2: 75000 }, [{ territoryKm2: 999 }]), 75000);
  assert.equal(resolveEffectiveTerritoryKm2({ isConfederation: false, territories: 42000 }), 42000);
  assert.equal(resolveEffectiveTerritoryKm2({ isConfederation: true, territoryKm2: 0 }, []), 0);
  assert.equal(resolveEffectiveTerritoryKm2({ isConfederation: true, territoryKm2: 0 }, [{ territoryKm2: 80000 }]), 80000);
  assert.equal(
    resolveEffectiveTerritoryKm2({ isConfederation: true, territoryKm2: 0 }, [{ territoryKm2: 150000 }, { territories: 100200 }]),
    250200
  );
  assert.match(effectiveTerritoryKm2Sql('member_state'), /absorbed_into_state_id IS NULL/);
});

test('backend vraća isti zbir teritorija članica na registru, stranici države i u UN snimku', async () => {
  const scenario = await buildScenario();
  const simulation = await findSimulationById(scenario.simulationId);
  const simConfed = simulation.states.find((item) => item.id === scenario.confedId);
  const simEmpty = simulation.states.find((item) => item.id === scenario.emptyConfedId);
  const simOrdinary = simulation.states.find((item) => item.id === scenario.ordinaryId);
  assert.equal(simConfed.territoryKm2, 250200);
  assert.equal(simEmpty.territoryKm2, 0);
  assert.equal(simOrdinary.territoryKm2, 75000);

  const econConfed = await findEconomyState(scenario.simulationId, scenario.confedId);
  assert.equal(econConfed.territoryKm2, 250200);
  assert.equal(econConfed.members.length, 2, 'apsorbovana članica se ne uračunava');
  assert.equal((await findEconomyState(scenario.simulationId, scenario.emptyConfedId)).territoryKm2, 0);
  assert.equal((await findEconomyState(scenario.simulationId, scenario.ordinaryId)).territoryKm2, 75000);

  const recordConfed = await getSimulationStateRecord(scenario.simulationId, scenario.confedId);
  const recordOrdinary = await getSimulationStateRecord(scenario.simulationId, scenario.ordinaryId);
  assert.equal(recordConfed.state.territoryKm2, 250200);
  assert.equal(recordOrdinary.state.territoryKm2, 75000);

  const unSnapshot = await getSimulationUnSnapshot(scenario.simulationId);
  const unConfed = unSnapshot.memberStates.find((item) => item.stateId === scenario.confedId);
  const unEmpty = unSnapshot.memberStates.find((item) => item.stateId === scenario.emptyConfedId);
  const unOrdinary = unSnapshot.memberStates.find((item) => item.stateId === scenario.ordinaryId);
  assert.equal(unConfed.territories, 250200);
  assert.equal(unEmpty.territories, 0);
  assert.equal(unOrdinary.territories, 75000);

  const compConfed = unSnapshot.complianceBoard.find((item) => item.stateId === scenario.confedId);
  const compOrdinary = unSnapshot.complianceBoard.find((item) => item.stateId === scenario.ordinaryId);
  assert.equal(compConfed.territory, 250200);
  assert.equal(compOrdinary.territory, 75000);

  assert.equal((await loadUnMemberMetricsForState(scenario.simulationId, scenario.confedId)).territory, 250200);
  assert.equal((await loadUnMemberMetricsForState(scenario.simulationId, scenario.ordinaryId)).territory, 75000);
});

test('StateTerritoryCard, StateTerritoryDesk i UnMemberCard prikazuju tačnu površinu konfederacije i obične države', async (t) => {
  const scenario = await buildScenario();
  const confedRecord = await getSimulationStateRecord(scenario.simulationId, scenario.confedId);
  const ordinaryRecord = await getSimulationStateRecord(scenario.simulationId, scenario.ordinaryId);
  const unSnapshot = await getSimulationUnSnapshot(scenario.simulationId);
  const unConfed = unSnapshot.memberStates.find((item) => item.stateId === scenario.confedId);
  const unOrdinary = unSnapshot.memberStates.find((item) => item.stateId === scenario.ordinaryId);
  const manage = { busyAction: '', onRefresh() {}, onChangeCapital() {}, onInvestInfrastructure() {}, onInvestFactories() {} };

  const overviewView = await mountWithMultiplayer(
    t,
    scenario.simulationId,
    [scenario.confedId, scenario.ordinaryId],
    h(
      'div',
      null,
      h(StateTerritoryCard, {
        simulationId: scenario.simulationId,
        mapRecord: null,
        state: confedRecord.state,
        stateColor: '#247BB4'
      }),
      h(StateTerritoryCard, {
        simulationId: scenario.simulationId,
        mapRecord: null,
        state: ordinaryRecord.state,
        stateColor: '#558833'
      })
    ),
    `/simulations/${scenario.simulationId}/states/${scenario.confedId}`
  );
  assert.match(overviewView.container.textContent, /250\.200 km²/);
  assert.match(overviewView.container.textContent, /75\.000 km²/);

  const factsView = await mountWithMultiplayer(
    t,
    scenario.simulationId,
    [scenario.confedId, scenario.ordinaryId],
    h('div', null, ...[confedRecord, ordinaryRecord].map((record) => h(StateFacts, { key: record.state.id, simulationId: scenario.simulationId, record, occupiedCount: 0, rank: null }))),
    `/simulations/${scenario.simulationId}/states/${scenario.confedId}`
  );
  assert.match(factsView.container.textContent, /250\.200 km²[\s\S]*75\.000 km²/);

  const territoryView = await mountWithMultiplayer(
    t,
    scenario.simulationId,
    [scenario.confedId, scenario.ordinaryId],
    h(
      'div',
      null,
      h(StateTerritoryDesk, {
        simulationId: scenario.simulationId,
        record: confedRecord,
        manage,
        activeKey: 'cities',
        onOpenSection() {}
      }),
      h(StateTerritoryDesk, {
        simulationId: scenario.simulationId,
        record: ordinaryRecord,
        manage,
        activeKey: 'cities',
        onOpenSection() {}
      })
    ),
    `/simulations/${scenario.simulationId}/states/${scenario.confedId}?tab=cities`
  );
  assert.match(territoryView.container.textContent, /250\.200 km²/);
  assert.match(territoryView.container.textContent, /75\.000 km²/);

  const unView = await mountWithMultiplayer(
    t,
    scenario.simulationId,
    [scenario.confedId, scenario.ordinaryId],
    h(
      'div',
      null,
      h(UnMemberCard, { member: unConfed, complianceRow: null, isBusy: false, onEndMembership() {} }),
      h(UnMemberCard, { member: unOrdinary, complianceRow: null, isBusy: false, onEndMembership() {} })
    ),
    `/simulations/${scenario.simulationId}/un?tab=assembly&section=members`
  );
  assert.match(unView.container.textContent, /250\.200/);
  assert.match(unView.container.textContent, /75\.000/);
});

test.after(removeTemporaryDatabase);
