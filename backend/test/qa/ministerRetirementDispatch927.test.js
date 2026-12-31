import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { GOVERNMENT_POSTS, MINISTER_RETIRED_KIND, resolvePostLabel } from '../../../shared/government/index.js';
import { createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';
import { fakeDocument } from '../helpers/frontendFakeDom.js';
import { React, assertSameNode, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// Depeša o penziji ministra: glavno dugme „Imenuj novog“ za svih 8 resora (REQ-SW-1368, Issue #927).
const government = await import('../../src/services/government/governmentActionService.js');
const decisions = await import('../../src/services/government/pendingDecisionService.js');
const { insertMinisterRetirementNotices } = await import('../../src/repositories/government/ministerRetirementRepository.js');
const { insertEngineer } = await import('../../src/repositories/simulationEngineerRepository.js');
const { listStateGovernmentPosts } = await import('../../src/repositories/simulationGovernmentRepository.js');
const { prepareGovernmentTurn, vacateRetiringPosts } = await import('../../src/services/educationTurn/turnGovernment.js');

test.after(removeTemporaryDatabase);

const load = (relative) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${relative}`, import.meta.url)));
const PendingDecisionActions = load('components/government/PendingDecisionActions.jsx').default;
const PendingDecisionsBar = load('components/government/PendingDecisionsBar.jsx').default;
const CabinetDesk = load('components/government/cabinet/CabinetDesk.jsx').default;
const { isMinisterPostFilled, ministryAppointHref } = load('utils/governmentDeskUi.js');
const { resolveDossierKey } = load('utils/dispatchUi.js');

function addEngineer(simulationId, stateId, firstName, changes = {}) {
  return insertEngineer(simulationId, {
    firstName, lastName: 'Kandidat', skill: 'development', level: 2, xp: 0,
    homeStateId: stateId, workStateId: stateId, universityId: null, universityName: '',
    graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: 0, perkKey: 'industrialist', ...changes
  });
}

function makeCabinetRecord(posts) {
  return {
    turnNumber: 40,
    state: { id: 42, name: 'Test država' },
    posts: GOVERNMENT_POSTS.map((post) => ({
      post, label: resolvePostLabel(post), isPremier: post === 'premier',
      holder: posts[post]?.holder ?? null, contribution: null, coordination: null
    })),
    managed: {}, pendingDecisions: [], recentDecisions: [], candidates: [], bonusTexts: [], reshuffle: null
  };
}

function makeCabinet(record) {
  return load('utils/governmentCabinetUi.js').buildCabinet(record);
}

test('ministryAppointHref pokriva svih osam resora vlade (Odbrana i 7 ostalih)', () => {
  assert.equal(GOVERNMENT_POSTS.length, 8);
  for (const post of GOVERNMENT_POSTS) {
    const href = ministryAppointHref(7, 42, post, { defenseDesk: true });
    if (post === 'defense') {
      assert.equal(href, '/simulations/7/states/42?tab=defense&defenseView=mandate&candidate=1');
    } else {
      assert.equal(href, `/simulations/7/states/42?tab=government&cabinetPost=${post}&candidate=1`);
    }
  }
  assert.equal(
    ministryAppointHref(7, 42, 'defense', { defenseDesk: false }),
    '/simulations/7/states/42?tab=government&cabinetPost=defense&candidate=1'
  );
  assert.equal(
    ministryAppointHref(7, 42, 'industry', { returnTo: '/simulations/7/states/42?tab=overview' }),
    '/simulations/7/states/42?tab=government&cabinetPost=industry&candidate=1&from=%2Fsimulations%2F7%2Fstates%2F42%3Ftab%3Doverview'
  );
  assert.equal(ministryAppointHref(null, 42, 'industry'), null);
});

test('prazno mjesto: glavno „Imenuj novog“, sporedno „Pročitano“, ne označava pročitano; popunjeno: samo „Pročitano“', async () => {
  const simulationId = await createSimulation('Penzija 927');
  await run("UPDATE simulations SET mode = 'gm', turn_number = 40 WHERE id = ?;", [simulationId]);
  const stateId = await createState(simulationId, 'Republika', 100);
  const oldId = await addEngineer(simulationId, stateId, 'Stari', { graduatedTurn: 0 });
  const newId = await addEngineer(simulationId, stateId, 'Novi', { graduatedTurn: 35 });

  await government.appointGovernmentMember(simulationId, stateId, { post: 'industry', engineerId: oldId });
  const { postByEngineerId, stateByEngineerId } = await prepareGovernmentTurn(simulationId);
  const retiring = (await listStateGovernmentPosts(stateId)).map(({ engineer }) => engineer);
  const vacated = await vacateRetiringPosts(retiring, postByEngineerId, stateByEngineerId);
  assert.equal(await insertMinisterRetirementNotices(simulationId, 40, vacated), 1);

  const openVacant = (await decisions.getOpenPendingDecisionsForSimulation(simulationId)).pending
    .find(({ kind }) => kind === MINISTER_RETIRED_KIND);
  assert.equal(openVacant.simulationId, simulationId);
  assert.equal(openVacant.postFilled, false);
  assert.equal(resolveDossierKey({ key: 'Enter', targetTag: 'DIV', busy: false, decision: openVacant }), null);

  let answered = 0;
  let navigated = 0;
  const vacantView = await mount(React.createElement(PendingDecisionActions, {
    decision: openVacant, canEdit: true, onAnswer: () => { answered += 1; }, onNavigate: () => { navigated += 1; }
  }));
  try {
    const appointLink = findButton(vacantView.container, 'Imenuj novog');
    const readButton = findButton(vacantView.container, 'Pročitano');
    assert.ok(appointLink, 'očekivano dugme „Imenuj novog“');
    assert.ok(readButton, 'očekivano dugme „Pročitano“');
    assert.match(appointLink.getAttribute('class'), /\bvariant-primary\b/);
    assert.match(readButton.getAttribute('class'), /\bvariant-secondary\b/);
    assert.equal(appointLink.getAttribute('href'), `/simulations/${simulationId}/states/${stateId}?tab=government&cabinetPost=industry&candidate=1`);
    await click(appointLink);
    assert.equal(navigated, 1);
    assert.equal(answered, 0);
    assert.equal(vacantView.location.pathname, `/simulations/${simulationId}/states/${stateId}`);
    assert.equal(vacantView.location.search, '?tab=government&cabinetPost=industry&candidate=1');
  } finally { await vacantView.unmount(); }

  assert.equal((await decisions.getPendingDecisionsRecord(simulationId, stateId)).pending.find(({ id }) => id === openVacant.id).status, 'pending');
  await government.appointGovernmentMember(simulationId, stateId, { post: 'industry', engineerId: newId });
  // Imenovanje samo zatvara depešu (REQ-SW-1510, Issue #1140); zastarjela kopija na ekranu nudi samo „Pročitano“.
  const { pending, recent } = await decisions.getPendingDecisionsRecord(simulationId, stateId);
  assert.equal(pending.some(({ id }) => id === openVacant.id), false);
  const closed = recent.find(({ id }) => id === openVacant.id);
  assert.deepEqual([closed.status, closed.resultNote, closed.postFilled], ['confirmed', 'Imenovan novi nosilac: Novi Kandidat.', true]);
  const openFilled = { ...openVacant, postFilled: true };
  assert.equal(resolveDossierKey({ key: 'Enter', targetTag: 'DIV', busy: false, decision: openFilled }), 'confirm');

  const filledView = await mount(React.createElement(PendingDecisionActions, {
    decision: openFilled, simulationId, canEdit: true, onAnswer: () => { answered += 1; }
  }));
  try {
    assertSameNode(findButton(filledView.container, 'Imenuj novog'), null, 'popunjeno mjesto ne nudi imenovanje');
    assert.match(findButton(filledView.container, 'Pročitano').getAttribute('class'), /\bvariant-primary\b/);
  } finally { await filledView.unmount(); }
});

test('PendingDecisionsBar daje prednost svježem record.posts u odnosu na zastarjelo postFilled', async () => {
  const decision = {
    id: 501,
    simulationId: 7,
    stateId: 42,
    post: 'finance',
    postFilled: false,
    kind: MINISTER_RETIRED_KIND,
    optionKey: 'finance.retirement',
    summary: 'Petar Petrović (Ministarstvo finansija) je otišao u penziju.',
    payload: { fullName: 'Petar Petrović', post: 'finance', postLabel: 'Ministarstvo finansija', turn: 39, careerTurns: 40 },
    expiresTurn: 42
  };
  const recordFilled = {
    ...makeCabinetRecord({ finance: { holder: { id: 9, fullName: 'Ana Anić', perkLevel: 5 } } }),
    pendingDecisions: [decision]
  };
  assert.equal(isMinisterPostFilled(decision, recordFilled), true);
  const view = await mount(React.createElement(PendingDecisionsBar, {
    simulationId: 7, stateId: 42, record: recordFilled, canEdit: true, onAnswered() {}
  }));
  try {
    assertSameNode(findButton(view.container, 'Imenuj novog'), null, 'svjež record.posts krije „Imenuj novog“');
    assert.match(findButton(view.container, 'Pročitano').getAttribute('class'), /\bvariant-primary\b/);
  } finally {
    await view.unmount();
  }
});

test('CabinetDesk otvara izbor kandidata na ?cabinetPost=...&candidate=1 za prazno mjesto i premijera', async () => {
  const vacantRecord = makeCabinetRecord({
    finance: { holder: null },
    industry: { holder: { id: 10, fullName: 'Marko Marković', perkLevel: 4 } },
    premier: { holder: { id: 11, fullName: 'Jovan Jovanović', perkLevel: 6 } }
  });
  const mkGov = (record) => ({ record, busy: false, error: '', notice: '', reload() {}, appoint: async () => true, dismiss: async () => true });
  const reshuffle = { active: false, entries: [], pick() {} };

  const vacantView = await mount(React.createElement(CabinetDesk, {
    government: mkGov(vacantRecord), cabinet: makeCabinet(vacantRecord), reshuffle,
    simulationId: 7, stateId: 42, canEdit: true, canUseGmTools: false, defenseDesk: true
  }), { path: '/simulations/7/states/42?tab=government&cabinetPost=finance&candidate=1' });
  try {
    assert.match(fakeDocument.body.textContent, /Kandidati · Ministarstvo finansija/);
    await click(findButton(fakeDocument.body, 'Nazad'));
    assert.equal(vacantView.location.search, '?tab=government&cabinetPost=finance');
    assert.doesNotMatch(fakeDocument.body.textContent, /Kandidati · Ministarstvo finansija/);
  } finally {
    await vacantView.unmount();
  }

  const filledView = await mount(React.createElement(CabinetDesk, {
    government: mkGov(vacantRecord), cabinet: makeCabinet(vacantRecord), reshuffle,
    simulationId: 7, stateId: 42, canEdit: true, canUseGmTools: false, defenseDesk: true
  }), { path: '/simulations/7/states/42?tab=government&cabinetPost=industry&candidate=1' });
  try {
    assert.doesNotMatch(fakeDocument.body.textContent, /Kandidati · Ministarstvo industrije/);
  } finally {
    await filledView.unmount();
  }

  const premierView = await mount(React.createElement(CabinetDesk, {
    government: mkGov(vacantRecord), cabinet: makeCabinet(vacantRecord), reshuffle,
    simulationId: 7, stateId: 42, canEdit: true, canUseGmTools: false, defenseDesk: true
  }), { path: '/simulations/7/states/42?tab=government&cabinetPost=premier&candidate=1' });
  try {
    assert.match(fakeDocument.body.textContent, /Kandidati · Premijer/);
  } finally {
    await premierView.unmount();
  }
});
