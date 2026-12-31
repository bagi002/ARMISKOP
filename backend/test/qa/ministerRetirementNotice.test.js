import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { ENGINEER_CAREER_TURNS } from '../../../shared/education/index.js';
import { MINISTER_RETIRED_KIND, describeRetirementOutlook } from '../../../shared/government/index.js';
import { createSimulation, createState, removeTemporaryDatabase, run } from '../helpers/warBattleTestHarness.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// Penzija ministra: depesa u Vladi i upozorenje pri imenovanju (REQ-SW-1180..1183, Issue #554).
const government = await import('../../src/services/government/governmentActionService.js');
const decisions = await import('../../src/services/government/pendingDecisionService.js');
const { getStateGovernmentRecord } = await import('../../src/services/government/governmentReadService.js');
const { prepareGovernmentTurn, vacateRetiringPosts } = await import('../../src/services/educationTurn/turnGovernment.js');
const { insertMinisterRetirementNotices } = await import('../../src/repositories/government/ministerRetirementRepository.js');
const { insertEngineer } = await import('../../src/repositories/simulationEngineerRepository.js');
const { listStateGovernmentPosts } = await import('../../src/repositories/simulationGovernmentRepository.js');

test.after(removeTemporaryDatabase);
const load = (relative) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${relative}`, import.meta.url)));

function addEngineer(simulationId, stateId, firstName, changes = {}) {
  return insertEngineer(simulationId, {
    firstName, lastName: 'Penzić', skill: 'development', level: 1, xp: 0,
    homeStateId: stateId, workStateId: stateId, universityId: null, universityName: '',
    graduatedTurn: 0, arrivedStateTurn: 0, unemployedSince: 0, perkKey: 'industrialist', ...changes
  });
}

async function retireAll(simulationId, turnNumber) {
  const { postByEngineerId, stateByEngineerId } = await prepareGovernmentTurn(simulationId);
  const posts = await listStateGovernmentPosts(stateIdOf.get(simulationId));
  const retiring = posts.map(({ engineer }) => engineer).filter((engineer) => turnNumber - engineer.graduatedTurn >= ENGINEER_CAREER_TURNS);
  const vacated = await vacateRetiringPosts(retiring, postByEngineerId, stateByEngineerId);
  return { vacated, inserted: await insertMinisterRetirementNotices(simulationId, turnNumber, vacated) };
}

const stateIdOf = new Map();
async function createGame(name, mode = 'gm') {
  const simulationId = await createSimulation(name);
  await run('UPDATE simulations SET mode = ? WHERE id = ?;', [mode, simulationId]);
  const stateId = await createState(simulationId, `Država ${name}`, 100);
  stateIdOf.set(simulationId, stateId);
  return { simulationId, stateId };
}

const retirementNotices = async (stateId, simulationId) => (await decisions.getPendingDecisionsRecord(simulationId, stateId)).pending
  .filter(({ kind }) => kind === MINISTER_RETIRED_KIND);

test('izgled penzije: preostali potezi i upozorenje do 3 poteza', () => {
  assert.equal(ENGINEER_CAREER_TURNS, 40);
  assert.deepEqual(describeRetirementOutlook(0, 30), { remainingTurns: 10, servedTurns: 30, warning: false, text: 'Do penzije: 10 poteza.' });
  const near = describeRetirementOutlook(0, 37);
  assert.equal(near.remainingTurns, 3);
  assert.equal(near.warning, true);
  assert.match(near.text, /penziju za 3 poteza/);
  assert.match(describeRetirementOutlook(0, 39).text, /za 1 potez;/);
  assert.equal(describeRetirementOutlook(0, 36).warning, false);
});

test('GM partija: penzija ministra prazni funkciju i šalje depešu koja se samo pročita', async () => {
  const { simulationId, stateId } = await createGame('GM penzija');
  const premierId = await addEngineer(simulationId, stateId, 'Mladen', { graduatedTurn: 30 });
  const ministerId = await addEngineer(simulationId, stateId, 'Stevan');
  await government.appointGovernmentMember(simulationId, stateId, { post: 'premier', engineerId: premierId });
  await government.appointGovernmentMember(simulationId, stateId, { post: 'industry', engineerId: ministerId });
  await run('UPDATE simulations SET turn_number = 40 WHERE id = ?;', [simulationId]);

  const { vacated, inserted } = await retireAll(simulationId, 40);
  assert.deepEqual(vacated.map(({ post, stateId: owner }) => [post, owner]), [['industry', stateId]]);
  assert.equal(inserted, 1);
  assert.deepEqual((await listStateGovernmentPosts(stateId)).map(({ post }) => post), ['premier']);
  const [notice, ...rest] = await retirementNotices(stateId, simulationId);
  assert.equal(rest.length, 0);
  assert.equal(notice.payload.fullName, 'Stevan Penzić');
  assert.equal(notice.payload.reason, 'penzija');
  assert.match(notice.summary, /Stevan Penzić \(.+\) je otišao u penziju/);

  const card = load('utils/governmentCabinetUi.js').describePendingDecision(notice, { turnNumber: 40 });
  assert.match(card.consequence, /dostigao je 40 poteza karijere/);
  const actions = renderInRouter(React.createElement(load('components/government/PendingDecisionActions.jsx').default, {
    decision: notice, canEdit: true, onAnswer() {}
  }));
  assert.match(actions, /Pročitano/);
  assert.doesNotMatch(actions, /Odbij/);

  await decisions.answerPendingDecision(simulationId, stateId, notice.id, 'confirm');
  const { recent } = await decisions.getPendingDecisionsRecord(simulationId, stateId);
  assert.equal(recent.find(({ id }) => id === notice.id).status, 'confirmed');
});

test('Samostalna igra: AI država ne dobija depešu, država igrača dobija', async () => {
  const { simulationId, stateId } = await createGame('SP penzija', 'single_player');
  const ministerId = await addEngineer(simulationId, stateId, 'Dragan');
  await government.appointGovernmentMember(simulationId, stateId, { post: 'premier', engineerId: ministerId });
  assert.equal((await retireAll(simulationId, 40)).inserted, 0);

  const playerId = Number((await run("INSERT INTO simulation_players (simulation_id, name) VALUES (?, 'Ana');", [simulationId])).lastID);
  await run('UPDATE simulation_states SET player_id = ? WHERE id = ?;', [playerId, stateId]);
  const nextId = await addEngineer(simulationId, stateId, 'Jovan', { graduatedTurn: 10 });
  await government.appointGovernmentMember(simulationId, stateId, { post: 'premier', engineerId: nextId });
  assert.equal((await retireAll(simulationId, 50)).inserted, 1);
  assert.equal((await retirementNotices(stateId, simulationId))[0].payload.postLabel, 'Premijer');
});

// Issue #1140 (REQ-SW-1510)
test('imenovanje zatvara samo depešu tog resora te države', async () => {
  const { simulationId, stateId } = await createGame('Zatvaranje depeše');
  const otherId = await createState(simulationId, 'Susjed', 100);
  const engineer = { id: 1, firstName: 'Stari', lastName: 'Ministar' };
  await run('UPDATE simulations SET turn_number = 40 WHERE id = ?;', [simulationId]);
  await insertMinisterRetirementNotices(simulationId, 40, [
    { stateId, post: 'industry', engineer }, { stateId, post: 'finance', engineer }, { stateId: otherId, post: 'industry', engineer }
  ]);
  const newId = await addEngineer(simulationId, stateId, 'Novi', { graduatedTurn: 30 });
  const record = await government.appointGovernmentMember(simulationId, stateId, { post: 'industry', engineerId: newId });
  assert.deepEqual(record.pendingDecisions.map(({ post }) => post), ['finance'], 'odgovor na imenovanje je već bez depeše');
  assert.deepEqual((await retirementNotices(stateId, simulationId)).map(({ post }) => post), ['finance']);
  assert.deepEqual((await retirementNotices(otherId, simulationId)).map(({ post }) => post), ['industry']);
});

test('imenovanje i kandidati nose poteze do penzije i upozorenje', async () => {
  const { simulationId, stateId } = await createGame('Imenovanje');
  await run('UPDATE simulations SET turn_number = 38 WHERE id = ?;', [simulationId]);
  const oldId = await addEngineer(simulationId, stateId, 'Stari');
  const youngId = await addEngineer(simulationId, stateId, 'Mladi', { graduatedTurn: 30 });

  const record = await getStateGovernmentRecord(simulationId, stateId);
  const byId = new Map(record.candidates.map((candidate) => [candidate.id, candidate]));
  assert.equal(byId.get(oldId).retirement.remainingTurns, 2);
  assert.equal(byId.get(oldId).retirement.warning, true);
  assert.equal(byId.get(youngId).retirement.warning, false);

  const appointed = await government.appointGovernmentMember(simulationId, stateId, { post: 'premier', engineerId: oldId });
  assert.equal(appointed.appointment.warning, true);
  assert.equal(appointed.appointment.remainingTurns, 2);
  const premier = appointed.posts.find(({ isPremier }) => isPremier);
  assert.equal(premier.holder.retirement.warning, true);

  const seat = load('utils/governmentCabinetUi.js').buildCabinetSeat(premier);
  assert.equal(seat.retirement.label, 'Penzija za 2');
  const note = renderInRouter(React.createElement(load('components/government/RetirementNote.jsx').default, {
    retirement: byId.get(oldId).retirement
  }));
  assert.match(note, /is-warning/);
  assert.match(note, /penziju za 2 poteza/);
});
