import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { all, buildWarScenario, removeTemporaryDatabase, run, strongTank, weakTank } from '../helpers/warBattleTestHarness.js';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1455 (Issue #907): igraču se na naslovnoj izdvaja priča koja ga pogađa, sa jednom radnjom dok predmet traje.
const { getLatestChronicleEdition } = await import('../../src/services/chronicle/simulationChronicleService.js');
const { listWarSubjects } = await import('../../src/repositories/simulationChronicleSubjectsRepository.js');
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url)));
const { isReaderStory, personalizeEdition, resolveStoryAction } = load('utils/newspaper/paperReader.js');
const { editionStories } = load('utils/chronicleUi.js');
const { PaperContext } = load('components/newspaper/PaperContext.jsx');
const PaperStory = load('components/newspaper/PaperStory.jsx').default;

const story = (key, importance, links = [], extra = {}) => ({ key, importance, type: 'army_growth', category: 'war', title: key, body: '', details: [], links, ...extra });
const state = (id) => ({ kind: 'state', id, label: `Država ${id}` });
const ownsState = (id) => Number(id) === 1;
const subjects = (war = {}) => ({
  isCurrent: true, stateIds: [1, 2],
  wars: { 5: { isActive: true, isNegotiated: false, stateIds: [1, 2], activeStateIds: [1, 2], ...war } }
});
const own = (data) => (entry) => isReaderStory(entry, ownsState, data);

test('najvažnija priča o igraču ide na vrh, a nijedna vijest ne nestaje', () => {
  const edition = {
    lead: story('svijet', 90, [state(3)]), stories: [story('a', 60, [state(2)]), story('moja-mala', 40, [state(1)])],
    briefs: [story('rat', 55, [{ kind: 'battle', id: 9, warId: 5 }])], more: [story('kraj', 5)], frontline: []
  };
  const frozen = JSON.stringify(edition);
  const shown = personalizeEdition(edition, own(subjects()));
  assert.equal(shown.lead.key, 'rat');
  assert.equal(shown.stories[0].key, 'svijet');
  assert.deepEqual(editionStories(shown).map(({ key }) => key).sort(), editionStories(edition).map(({ key }) => key).sort());
  assert.equal(JSON.stringify(edition), frozen, 'izdanje se ne mijenja');
  assert.equal(personalizeEdition(edition, own(null)).lead.key, 'moja-mala', 'bez predmeta važe samo veze na državu');
});

test('sadašnji naslov ostaje bez priče o igraču i kad je glavna vijest već o njemu', () => {
  const foreign = { lead: story('svijet', 90, [state(3)]), stories: [story('a', 60, [state(2)])] };
  assert.equal(personalizeEdition(foreign, own(subjects())), foreign);
  const mine = { lead: story('moja', 10, [state(1)]), stories: [story('veća', 60, [state(1)])] };
  assert.equal(personalizeEdition(mine, own(subjects())), mine);
  assert.equal(personalizeEdition({ lead: null, stories: [] }, own(null)).lead, null);
});

test('radnja prati predmet: pregovor, rat ili odnosi, a za završen je nema', () => {
  const action = (entry, data) => resolveStoryAction({ story: entry, subjects: data, ownsState, simulationId: 7 });
  const war = story('rat', 50, [{ kind: 'war', id: 5 }]);
  assert.deepEqual(action(war, subjects()), { label: 'Pogledaj rat', to: '/simulations/7/wars/5' });
  assert.deepEqual(action(war, subjects({ isNegotiated: true })), { label: 'Otvori pregovor', to: '/simulations/7/wars/5?tab=negotiations' });
  assert.equal(action(war, subjects({ isActive: false })), null);
  assert.equal(action(war, subjects({ activeStateIds: [2] })), null, 'igrač je izašao iz rata');
  assert.equal(action(war, null), null, 'stari odgovor bez predmeta');
  const treaty = story('sporazum', 50, [state(1), state(2)], { type: 'diplo_treaty_signed' });
  assert.deepEqual(action(treaty, subjects()), { label: 'Otvori odnose', to: '/simulations/7/diplomacy?with=2' });
  assert.equal(action(treaty, { ...subjects(), isCurrent: false }), null, 'staro izdanje');
  assert.equal(action(treaty, { ...subjects(), stateIds: [1] }), null, 'druga država više ne postoji');
  assert.equal(action({ ...treaty, type: 'diplo_confederation_budget_request_accepted' }, subjects()), null);
});

test('radnja stoji samo ispod glavne priče', () => {
  const entry = { key: 'rat', story: story('rat', 50, [{ kind: 'war', id: 5, label: 'Rat' }]), body: '', details: [], isOwn: true };
  const show = (level) => renderInRouter(React.createElement(PaperContext.Provider, {
    value: { simulationId: 7, subjects: subjects(), ownsState, goToPage() {}, places: { continuationPages: new Map() } }
  }, React.createElement(PaperStory, { block: { entry, level }, pictureHeight: 0 })));
  assert.match(show('lead'), /class="paper-action"><a href="\/simulations\/7\/wars\/5">Pogledaj rat/);
  assert.doesNotMatch(show('story'), /paper-action/);
});

test('server šalje stanje rata uz izdanje, a zapis u bazi ostaje isti', async () => {
  const { simulationId, warId } = await buildWarScenario({ attackerStacks: [strongTank], defenderStacks: [weakTank] });
  const id = warId ?? (await all('SELECT id FROM simulation_wars WHERE simulation_id = ?;', [simulationId]))[0].id;
  const edition = await getLatestChronicleEdition(simulationId);
  assert.equal(edition.subjects.isCurrent, true);
  const rows = () => all('SELECT * FROM simulation_chronicle_editions WHERE simulation_id = ?;', [simulationId]);
  const before = await rows();
  assert.ok(!JSON.stringify(before).includes('isNegotiated'));
  const active = (await listWarSubjects(simulationId, [id]))[id];
  assert.deepEqual([active.isActive, active.isNegotiated, active.activeStateIds.length], [true, false, 2]);
  await run('INSERT INTO simulation_peace_negotiations (simulation_id, war_id) VALUES (?, ?);', [simulationId, id]);
  assert.equal((await listWarSubjects(simulationId, [id]))[id].isNegotiated, true);
  await getLatestChronicleEdition(simulationId);
  assert.deepEqual(await rows(), before);
});

test.after(removeTemporaryDatabase);
