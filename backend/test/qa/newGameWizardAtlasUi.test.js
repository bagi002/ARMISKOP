import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { GAME_MODES, describeQueryModeNotice, resolveCreationModeFromQuery } from '../../../frontend/src/utils/gameModeUi.js';
import { suggestGameName } from '../../../frontend/src/utils/newGameName.js';
import { buildWizardSummary } from '../../../frontend/src/utils/newGameSummaryUi.js';
import { buildWizardPayload, chooseSingleOwnership } from '../../../frontend/src/utils/newGameWizardUi.js';
import {
  applyModeChoice,
  applyScenario, applyWizardPatch,
  describeWizardProblem,
  fitPlayersToMode,
  isInlineField
} from '../../../frontend/src/utils/newGameWizardState.js';

// REQ-SW-961: čarobnjak nove igre u Atlasu (samostalna i mrežna igra, scenarij, države, pregled).

const src = (path) => new URL(`../../../frontend/src/${path}`, import.meta.url).pathname;
const read = (path) => readFileSync(src(path), 'utf8');
const nationalities = (names) => ({ nationalities: [{ id: 'n', name: 'Narod' }], stateNationalities: Object.fromEntries(names.map((name) => [name, 'n'])) });
const balkan = {
  id: 'balkan', name: 'Balkan', suggestedStartYear: 1950,
  states: [
    { name: 'FNRJ', type: 'confederation', memberStates: [{ name: 'Srbija' }, { name: 'Hrvatska' }] },
    { name: 'Bugarska' }, { name: 'Grčka' }
  ],
  scenario: nationalities(['FNRJ', 'Srbija', 'Hrvatska', 'Bugarska', 'Grčka'])
};
const later = { id: 'balkan-97', name: 'Balkan 1997', suggestedStartYear: 1997, states: [{ name: 'Hrvatska' }, { name: 'Srbija' }, { name: 'Bugarska' }], scenario: nationalities(['Hrvatska', 'Srbija', 'Bugarska']) };
const westeros = { id: 'westeros', name: 'Westeros', suggestedStartYear: 298, states: [{ name: 'Sjever' }, { name: 'Jug' }], scenario: nationalities(['Sjever', 'Jug']) };
const empty = { stepIndex: 0, mode: null, template: null, players: [], control: {}, name: '', startYear: '', notice: '', error: '', errorField: '' };
const step = applyWizardPatch;

test('samostalna i mrežna igra su glavne kartice, GM ostaje pauziran', () => {
  const [sp, mp, gm, gmMp] = GAME_MODES;
  assert.deepEqual([sp.title, mp.title], ['Samostalna igra', 'Mrežna igra']);
  assert.ok(sp.isBeta && mp.isBeta && sp.isAvailable && mp.isAvailable);
  assert.ok(!gm.isAvailable && !gmMp.isAvailable);
  assert.match(sp.summary, /jednu državu/);
  assert.match(mp.summary, /mreži/);
});

test('?mode= bira samo dostupan način igre; GM i nepoznata vrijednost ostaju na izboru uz poruku', () => {
  assert.equal(resolveCreationModeFromQuery('multiplayer'), 'multiplayer');
  assert.equal(resolveCreationModeFromQuery('gm'), null);
  assert.equal(describeQueryModeNotice(null), '');
  assert.equal(describeQueryModeNotice('single_player'), '');
  assert.match(describeQueryModeNotice('gm'), /„GM“ je pauziran.*samostalnu ili mrežnu igru/);
  assert.match(describeQueryModeNotice('nesto'), /ne postoji.*samostalnu ili mrežnu igru/);
});

test('povratak i ponovni izbor istog načina igre i scenarija čuvaju unos', () => {
  let wizard = step(empty, applyModeChoice(empty, 'multiplayer'));
  wizard = step(wizard, applyScenario(wizard, balkan));
  wizard = step(wizard, { players: [{ name: 'Ana', color: '#111111' }, { name: 'Boris', color: '#222222' }], name: 'Moja partija', startYear: '1955' });
  wizard = step(wizard, { control: { ...wizard.control, s0: 'ai', s1: 1, s2: 0 } });
  const again = step(step(wizard, applyModeChoice(wizard, 'multiplayer')), applyScenario(wizard, balkan));
  assert.deepEqual(again.players, wizard.players);
  assert.deepEqual(again.control, wizard.control);
  assert.equal(again.name, 'Moja partija');
  assert.equal(again.startYear, '1955');
  assert.equal(again.notice ?? '', '');
});

test('promjena scenarija prenosi državu po imenu, a nevažeći izbor objašnjava', () => {
  let sp = step(empty, applyModeChoice(empty, 'single_player'));
  sp = step(sp, applyScenario(sp, balkan));
  assert.equal(sp.name, suggestGameName(sp));
  assert.equal(sp.startYear, '1950');
  sp = step(sp, { control: chooseSingleOwnership(balkan, 's0m0') });
  const moved = step(sp, applyScenario(sp, later));
  assert.equal(moved.control.s1, 0, 'Srbija ostaje izabrana i u novom scenariju');
  assert.equal(moved.notice, '');
  assert.equal(moved.name, 'Srbija 1997', 'predloženo ime prati državu i godinu');
  assert.equal(moved.startYear, '1997');
  const lost = step(moved, applyScenario(moved, westeros));
  assert.match(lost.notice, /„Srbija“ ne postoji u scenariju „Westeros“.*više ne važi.*Izabrana je „Sjever“/);
  const custom = step(step(sp, { name: 'Moja', startYear: '1960' }), {});
  const kept = applyScenario(custom, later);
  assert.equal(kept.name, 'Moja');
  assert.equal(kept.startYear, '1960');
});

test('mrežna igra zadržava dodjelu postojećih država i imenuje izgubljene', () => {
  let mp = step(empty, applyModeChoice(empty, 'multiplayer'));
  mp = step(mp, applyScenario(mp, balkan));
  mp = step(mp, { control: { ...chooseSingleOwnership(balkan, null), s0m1: 0, s2: 1 } });
  const next = step(mp, applyScenario(mp, later));
  assert.equal(next.control.s0, 0, 'Hrvatska ostaje igraču 1');
  assert.equal(next.control.s1, 'ai');
  assert.match(next.notice, /nema država „Grčka“.*poništena/);
  const changed = applyModeChoice(mp, 'single_player');
  assert.equal(changed.players.length, 1);
  assert.match(changed.notice, /Način igre je promijenjen/);
  assert.equal(fitPlayersToMode([{ name: 'Ana', color: '#1' }], 'multiplayer').length, 2);
});

test('greška koraka vodi fokus na prvo neispravno polje', () => {
  const base = { mode: 'multiplayer', template: westeros, control: { s0: 0, s1: 1 }, players: [{ name: 'Ana', color: '#1' }, { name: ' ', color: '#2' }] };
  assert.deepEqual(describeWizardProblem('states', base), { message: 'Svaki igrač mora imati ime.', field: 'player-1' });
  assert.equal(describeWizardProblem('states', { ...base, players: [{ name: 'Ana' }, { name: 'ana' }] }).field, 'player-1');
  assert.equal(describeWizardProblem('states', { ...base, players: [{ name: 'Ana' }, { name: 'Boris' }], control: { s0: 0, s1: 'ai' } }).field, 'states');
  assert.equal(describeWizardProblem('briefing', { startYear: '0' }).field, 'startYear');
  assert.equal(describeWizardProblem('briefing', { startYear: '1950' }), null);
  assert.ok(isInlineField('player-1') && isInlineField('startYear') && !isInlineField('states') && !isInlineField(''));
});

test('pregled prikazuje isti naziv, godinu i dodjelu kao zahtjev', () => {
  const wizard = { mode: 'multiplayer', template: balkan, name: '  ', startYear: '1952', players: [{ name: 'Ana ', color: '#1' }, { name: 'Boris', color: '#2' }],
    control: { ...chooseSingleOwnership(balkan, null), s0: 0, s2: 1 } };
  const summary = buildWizardSummary(wizard);
  const payload = buildWizardPayload(wizard);
  assert.equal(summary.name, payload.name);
  assert.equal(summary.startYear, String(payload.startYear));
  assert.deepEqual(summary.players.map((player) => [player.name, player.states]), [['Ana', ['FNRJ (konfederacija)']], ['Boris', ['Grčka']]]);
  assert.equal(buildWizardSummary({ ...wizard, startYear: '0' }).startYear, '');
  const sp = buildWizardSummary({ ...wizard, mode: 'single_player', players: [{ name: 'Igrač 1' }], control: chooseSingleOwnership(balkan, 's0m0') });
  assert.ok(sp.isSingle);
  assert.deepEqual(sp.players[0].states, ['Srbija · FNRJ']);
});

test('koraci se iscrtavaju u Atlasu sa FormField greškom i porukom o promjeni', () => {
  const { default: Briefing } = loadFrontendModule(src('components/newgame/WizardBriefingStep.jsx'));
  const { default: States } = loadFrontendModule(src('components/newgame/WizardStatesStep.jsx'));
  const actions = { next() {}, setName() {}, setStartYear() {}, setControl() {}, addPlayer() {}, removePlayer() {}, changePlayer() {} };
  const wizard = { mode: 'multiplayer', template: westeros, name: '', startYear: '0', players: [{ name: 'Ana', color: '#111111' }, { name: '', color: '#222222' }],
    control: { s0: 0, s1: 1 }, notice: 'U scenariju „Westeros“ nema država „Grčka“.', error: 'Svaki igrač mora imati ime.', errorField: 'player-1' };
  const states = renderInRouter(React.createElement(States, { wizard, actions }));
  assert.match(states, /role="status">U scenariju „Westeros“/);
  assert.match(states, /id="ng-field-player-1"[^>]*aria-invalid="true"/);
  assert.match(states, /Svaki igrač mora imati ime/);
  assert.match(states, /id="ng-field-states"/);
  const briefing = renderInRouter(React.createElement(Briefing, { wizard: { ...wizard, error: 'Pocetna godina…', errorField: 'startYear' }, actions }));
  assert.match(briefing, /ui-main-panel/);
  assert.match(briefing, /<h3 class="ng-summary-title">Westeros<\/h3>/);
  assert.match(briefing, /id="ng-field-startYear"[^>]*aria-invalid="true"/);
  assert.match(briefing, /Mrežna igra · Westeros/);
});

test('čarobnjak boje piše samo kroz --ui-* tokene i ne nudi tihi GM', () => {
  const css = read('styles/new-game-wizard.css');
  assert.doesNotMatch(css, /#[0-9a-f]{3,8}\b|rgba?\(|gradient\(/i);
  for (const file of ['components/newgame/WizardStateCard.jsx', 'components/newgame/WizardStatesStep.jsx', 'pages/CreateSimulationPage.jsx']) {
    assert.doesNotMatch(read(file), /#[0-9a-f]{6}\b/i, file);
  }
  const page = read('pages/CreateSimulationPage.jsx');
  assert.match(page, /describeQueryModeNotice/);
  assert.doesNotMatch(page, /Single player|Multiplayer/);
});
