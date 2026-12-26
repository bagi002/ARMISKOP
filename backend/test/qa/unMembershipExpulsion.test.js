import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { all, buildWarScenario, createState, removeTemporaryDatabase, run, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount, press } from '../helpers/frontendDomHarness.js';

const { endUnMembership } = await import('../../src/repositories/simulationUnMembershipExitRepository.js');
const { getSimulationUnSnapshot } = await import('../../src/repositories/simulationUnReadRepository.js');
const { createUnResolutionRecord, voteUnResolutionRecord } = await import('../../src/services/simulationUnService.js');

const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const UnMemberCard = load('components/UnMemberCard.jsx').default;
const UnMembersGrid = load('components/UnMembersGrid.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const {
  EXPULSION_MISSING_REASON,
  formatExpulsionResolutionList,
  resolveMemberExpulsionResolutions
} = load('utils/unMembersUi.js');
const h = React.createElement;

async function createUnScenario() {
  const scenario = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const thirdStateId = await createState(scenario.simulationId, 'Treća', 500);
  await run(
    'INSERT OR IGNORE INTO simulation_un_organizations (simulation_id, un_state_id, next_resolution_number) VALUES (?, ?, 1000);',
    [scenario.simulationId, scenario.attackerStateId]
  );
  for (const stateId of [scenario.attackerStateId, scenario.defenderStateId, thirdStateId]) {
    await run(
      'INSERT INTO simulation_un_memberships (simulation_id, state_id, joined_year, joined_month) VALUES (?, ?, 1950, 1);',
      [scenario.simulationId, stateId]
    );
  }
  return { ...scenario, thirdStateId };
}

async function createAndMaybeAdopt(scenario, rules, { adopt = true, title = 'Rezolucija' } = {}) {
  await createUnResolutionRecord(scenario.simulationId, {
    title, description: 'Opis testa', proposerStateId: scenario.attackerStateId, rules
  });
  const [row] = await all(
    'SELECT id, resolution_number FROM simulation_un_resolutions WHERE simulation_id = ? ORDER BY id DESC LIMIT 1;',
    [scenario.simulationId]
  );
  if (adopt) {
    await voteUnResolutionRecord(scenario.simulationId, row.id, { voterStateId: scenario.defenderStateId, vote: 'yes' });
  }
  return { id: Number(row.id), number: Number(row.resolution_number) };
}

async function mountWithMode(t, element, { mode = 'multiplayer', playerId = 1, states } = {}) {
  const before = globalThis.fetch;
  localStorage.setItem('armiskop.multiplayer.seat.8', String(playerId));
  const payload = {
    id: 8, mode, name: 'Partija',
    players: [{ id: 1, name: 'Ana' }, { id: 2, name: 'Marko' }],
    states: states ?? [
      { id: 1, playerId: 1, name: 'Republika' },
      { id: 2, playerId: 2, name: 'Kraljevina' }
    ]
  };
  globalThis.fetch = async () => new Response(JSON.stringify({ data: payload }));
  const view = await mount(h(MultiplayerProvider, { simulationId: 8 }, element), { path: '/simulations/8/un?tab=assembly&section=members' });
  t.after(async () => {
    await view.unmount();
    localStorage.removeItem('armiskop.multiplayer.seat.8');
    globalThis.fetch = before;
  });
  return view;
}

test('server odbija isključenje bez važeće ciljane policy rezolucije (poruka sa kvačicama)', async () => {
  const scenario = await createUnScenario();
  const target = (stateId) => ({ kind: 'restriction', type: 'market_embargo', targetScope: 'state', targetStateId: stateId });

  await assert.rejects(
    () => endUnMembership(scenario.simulationId, scenario.thirdStateId, { mode: 'expulsion' }),
    /Isključenje članice je moguće samo uz usvojenu i važeću rezoluciju sa pravilom ciljanim na tu članicu\./
  );

  // Pending ciljana rezolucija ne važi.
  await createAndMaybeAdopt(scenario, [target(scenario.thirdStateId)], { adopt: false, title: 'Na glasanju' });
  await assert.rejects(
    () => endUnMembership(scenario.simulationId, scenario.thirdStateId, { mode: 'expulsion' }),
    /važeću rezoluciju/
  );

  // Globalna usvojena rezolucija ne važi.
  await createAndMaybeAdopt(scenario, [{ kind: 'restriction', type: 'un_tax', amount: 2 }], { adopt: true, title: 'Globalna' });
  await assert.rejects(
    () => endUnMembership(scenario.simulationId, scenario.thirdStateId, { mode: 'expulsion' }),
    /važeću rezoluciju/
  );

  // Ciljana na drugu državu ne važi.
  await createAndMaybeAdopt(scenario, [target(scenario.defenderStateId)], { adopt: true, title: 'Druga država' });
  await assert.rejects(
    () => endUnMembership(scenario.simulationId, scenario.thirdStateId, { mode: 'expulsion' }),
    /važeću rezoluciju/
  );

  // Opozvana ili repeal rezolucija ne važi.
  const revoked = await createAndMaybeAdopt(scenario, [target(scenario.thirdStateId)], { adopt: true, title: 'Opozvana' });
  await run('UPDATE simulation_un_resolutions SET is_revoked = 1 WHERE id = ?;', [revoked.id]);
  await assert.rejects(
    () => endUnMembership(scenario.simulationId, scenario.thirdStateId, { mode: 'expulsion' }),
    /važeću rezoluciju/
  );

  const snapshot = await getSimulationUnSnapshot(scenario.simulationId);
  const thirdMember = snapshot.memberStates.find((m) => m.stateId === scenario.thirdStateId);
  const defenderMember = snapshot.memberStates.find((m) => m.stateId === scenario.defenderStateId);
  assert.equal(thirdMember.canExpel, false);
  assert.deepEqual(thirdMember.expulsionResolutionNumbers, []);
  assert.equal(defenderMember.canExpel, true);
  assert.equal(defenderMember.expulsionResolutionNumbers.length, 1);
});

test('server dopušta isključenje kada postoji usvojena važeća rezolucija ciljana na članicu', async () => {
  const scenario = await createUnScenario();
  const res = await createAndMaybeAdopt(
    scenario,
    [{ kind: 'restriction', type: 'market_embargo', targetScope: 'state', targetStateId: scenario.thirdStateId }],
    { adopt: true, title: 'Embargo na Treću' }
  );

  const before = await getSimulationUnSnapshot(scenario.simulationId);
  const targetMember = before.memberStates.find((m) => m.stateId === scenario.thirdStateId);
  assert.equal(targetMember.canExpel, true);
  assert.deepEqual(targetMember.expulsionResolutionNumbers, [res.number]);

  await endUnMembership(scenario.simulationId, scenario.thirdStateId, { mode: 'expulsion' });

  const after = await getSimulationUnSnapshot(scenario.simulationId);
  assert.equal(after.memberStates.some((m) => m.stateId === scenario.thirdStateId), false);
  assert.equal(after.membershipEvents.some((e) => e.stateId === scenario.thirdStateId && e.eventType === 'expulsion'), true);
});

test('pomoćna funkcija resolveMemberExpulsionResolutions preferira server i fallbackuje na rezolucije', () => {
  assert.deepEqual(resolveMemberExpulsionResolutions({ stateId: 2, expulsionResolutionNumbers: [1005] }, []), [1005]);
  const resolutions = [
    { resolutionNumber: 1001, status: 'adopted', resolutionKind: 'new', isRevoked: false, targetStateIds: [2] },
    { resolutionNumber: 1002, status: 'pending', resolutionKind: 'new', isRevoked: false, targetStateIds: [2] },
    { resolutionNumber: 1003, status: 'adopted', resolutionKind: 'repeal', isRevoked: false, targetStateIds: [2] },
    { resolutionNumber: 1004, status: 'adopted', resolutionKind: 'new', isRevoked: true, targetStateIds: [2] },
    { resolutionNumber: 1006, status: 'adopted', resolutionKind: 'amendment', isRevoked: false, rules: [{ targetScope: 'state', targetStateId: 2 }] }
  ];
  assert.deepEqual(resolveMemberExpulsionResolutions({ stateId: 2 }, resolutions), [1001, 1006]);
  assert.equal(formatExpulsionResolutionList([1001, 1006]), '#1001, #1006');
});

test('na igračevoj državi u SP/MP ostaje samo Istupanje bez menija Još i bez Isključenja', async (t) => {
  const member = { stateId: 1, stateName: 'Republika', budget: 1000, territories: 3, joinedYear: 1950, joinedMonth: 1, expulsionResolutionNumbers: [1001] };
  const view = await mountWithMode(t, h(UnMemberCard, {
    member, complianceRow: null, expulsionResolutionNumbers: [1001], isBusy: false, onEndMembership: () => {}
  }), { mode: 'multiplayer', playerId: 1 });

  assert.ok(findButton(view.container, 'Istupanje'));
  assertSameNode(findButton(view.container, 'Još'), null);
  assertSameNode(findButton(view.container, 'Isključenje'), null);
});

test('tuđa članica bez važeće rezolucije ima onemogućeno Isključenje u meniju Još sa razlogom i Esc vraća fokus', async (t) => {
  let called = 0;
  const member = { stateId: 2, stateName: 'Kraljevina', budget: 1000, territories: 2, joinedYear: 1950, joinedMonth: 1 };
  const view = await mountWithMode(t, h(UnMemberCard, {
    member, complianceRow: null, expulsionResolutionNumbers: [], isBusy: false, onEndMembership: () => { called += 1; }
  }), { mode: 'multiplayer', playerId: 1 });

  const moreBtn = findButton(view.container, 'Još');
  assert.ok(moreBtn);
  assertSameNode(findButton(view.container, 'Istupanje'), null);
  // Isključenje nije prikazano kao vidljivo dugme dok je meni zatvoren.
  assert.equal(moreBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(view.container.querySelector('.gs-popover').hasAttribute('hidden'), true);

  await click(moreBtn);
  assert.equal(moreBtn.getAttribute('aria-expanded'), 'true');
  assert.equal(view.container.querySelector('.gs-popover').hasAttribute('hidden'), false);
  const expelBtn = findButton(view.container, 'Isključenje');
  assert.equal(expelBtn.getAttribute('aria-disabled'), 'true');
  assert.ok(expelBtn.textContent.includes(EXPULSION_MISSING_REASON));

  await click(expelBtn);
  assert.equal(called, 0);

  await press('Escape');
  assert.equal(moreBtn.getAttribute('aria-expanded'), 'false');
  assert.equal(view.container.querySelector('.gs-popover').hasAttribute('hidden'), true);
  assertSameNode(document.activeElement, moreBtn);
});

test('tuđa članica sa važećom rezolucijom: Još -> Isključenje -> potvrda sa kvačicama -> Esc vraća fokus, Potvrdi izvršava', async (t) => {
  const calls = [];
  const member = { stateId: 2, stateName: 'Kraljevina', budget: 1000, territories: 2, joinedYear: 1950, joinedMonth: 1, expulsionResolutionNumbers: [1007] };
  const view = await mountWithMode(t, h(UnMembersGrid, {
    members: [member], complianceByStateId: new Map(), resolutions: [], isBusy: false,
    onEndMembership: async (m, mode) => { calls.push({ stateId: m.stateId, mode }); }
  }), { mode: 'multiplayer', playerId: 1 });

  await click(findButton(view.container, 'Još'));
  const expelBtn = findButton(view.container, 'Isključenje');
  assert.equal(expelBtn.getAttribute('aria-disabled'), null);
  assert.match(expelBtn.textContent, /važeće rezolucije #1007/);

  await click(expelBtn);
  const confirm = view.container.querySelector('.un-confirm');
  assert.ok(confirm);
  assert.match(confirm.textContent, /Isključiti Kraljevina iz UN na osnovu važeće rezolucije #1007\?/);
  assertSameNode(document.activeElement, findButton(confirm, 'Odustani'));

  await press('Escape');
  assertSameNode(view.container.querySelector('.un-confirm'), null);
  assertSameNode(document.activeElement, findButton(view.container, 'Još'));

  await click(findButton(view.container, 'Još'));
  await click(findButton(view.container, 'Isključenje'));
  await click(findButton(view.container.querySelector('.un-confirm'), 'Potvrdi'));
  assert.deepEqual(calls, [{ stateId: 2, mode: 'expulsion' }]);
});

test('GM mod zadržava i Istupanje i meni Još (bez gubitka radnji)', async (t) => {
  const member = { stateId: 1, stateName: 'Republika', budget: 1000, territories: 3, joinedYear: 1950, joinedMonth: 1 };
  const view = await mountWithMode(t, h(UnMemberCard, {
    member, complianceRow: null, expulsionResolutionNumbers: [], isBusy: false, onEndMembership: () => {}
  }), { mode: 'gm' });

  assert.ok(findButton(view.container, 'Istupanje'));
  assert.ok(findButton(view.container, 'Još'));
});

test.after(removeTemporaryDatabase);
