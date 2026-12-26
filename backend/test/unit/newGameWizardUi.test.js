import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCreationModeFromQuery } from '../../../frontend/src/utils/gameModeUi.js';
import {
  WIZARD_STEPS,
  buildWizardPayload,
  chooseSingleOwnership,
  formatStepLabel,
  listControlOptions,
  listPlayableSlots,
  remapControlAfterRemoval,
  resolveInitialWizardStep,
  resolveWizardStepIndex,
  summarizeControl,
  validateWizardStep
} from '../../../frontend/src/utils/newGameWizardUi.js';

// Nova igra kao ekrani glavnog menija (REQ-SW-579, REQ-SW-612).
const template = { id: 'westeros', name: 'Westeros', states: [{ name: 'Zapad' }, { name: 'Istok' }, { name: 'Prevoj' }],
  scenario: { nationalities: [{ id: 'n', name: 'Narod' }], stateNationalities: { Zapad: 'n', Istok: 'n', Prevoj: 'n' } } };
const confederationTemplate = {
  id: 'balkan',
  name: 'Balkan',
  states: [{
    name: 'FNR',
    type: 'confederation',
    startingBudgetEur: 100,
    memberStates: [
      { name: 'Srbija', territoryKm2: 1000, startingBudgetEur: 50 },
      { name: 'Hrvatska', territoryKm2: 800, startingBudgetEur: 40 }
    ]
  }, { name: 'Bugarska', territoryKm2: 900, startingBudgetEur: 60 }],
  scenario: { nationalities: [{ id: 'n', name: 'Narod' }], stateNationalities: { FNR: 'n', Srbija: 'n', Hrvatska: 'n', Bugarska: 'n' } }
};
const players = [{ name: 'Ana', color: '#111111' }, { name: 'Boris', color: '#222222' }];

test('koraci: način igre -> scenarij -> države -> pregled, bez generatora i dekora', () => {
  assert.deepEqual(WIZARD_STEPS.map((step) => step.key), ['mode', 'map', 'states', 'briefing']);
  assert.equal(formatStepLabel(1), 'KORAK 2/4 · SCENARIJ');
});

test('?map= preskace korak izbora mape naprijed i nazad', () => {
  assert.equal(resolveInitialWizardStep({}), 0);
  assert.equal(resolveInitialWizardStep({ mode: 'single_player' }), 1);
  assert.equal(resolveInitialWizardStep({ mode: 'multiplayer', mapId: 'balkan-1960' }), 2);
  assert.equal(resolveInitialWizardStep({ mode: resolveCreationModeFromQuery('gm'), mapId: 'balkan-1960' }), 0);
  assert.equal(resolveWizardStepIndex(0, 1, { skipMap: true }), 2);
  assert.equal(resolveWizardStepIndex(2, -1, { skipMap: true }), 0);
  assert.equal(resolveWizardStepIndex(0, 1, { skipMap: false }), 1);
});

test('bez mape iz kataloga nema dalje', () => {
  assert.match(validateWizardStep('map', { template: null }), /scenarij iz kataloga/);
  assert.equal(validateWizardStep('map', { template }), '');
  assert.match(validateWizardStep('map', { template: { ...template, scenario: undefined } }), /nema nacionalnosti/);
});

test('opcije dodjele po modu', () => {
  assert.deepEqual(listControlOptions('gm', []).map((option) => option.value), ['manual', 'ai']);
  assert.deepEqual(listControlOptions('multiplayer', players).map((option) => option.value), [0, 1, 'ai']);
  assert.deepEqual(listControlOptions('gm_multiplayer', players).map((option) => option.value), [0, 1]);
});

test('validacije drzava po modu', () => {
  assert.equal(validateWizardStep('states', {
    mode: 'single_player', template, players: [players[0]], control: { s0: 0, s1: 'ai', s2: 'ai' }
  }), '');
  assert.match(validateWizardStep('states', {
    mode: 'single_player', template, players: [players[0]], control: { s0: 0, s1: 0, s2: 'ai' }
  }), /tačno 1/);
  assert.match(validateWizardStep('states', {
    mode: 'multiplayer', template, players, control: { s0: 0, s1: 'ai', s2: 'ai' }
  }), /Igrač 2 nema/);
  assert.match(validateWizardStep('states', {
    mode: 'gm_multiplayer', template, players, control: { s0: 0, s1: 1, s2: 'ai' }
  }), /mora imati igrača/);
  assert.match(validateWizardStep('states', {
    mode: 'multiplayer', template, players: [players[0], { name: 'ana', color: '#333333' }], control: { s0: 0, s1: 1, s2: 'ai' }
  }), /različita/);
  assert.equal(validateWizardStep('states', {
    mode: 'gm', template, players: [], control: { s0: 'manual', s1: 'ai', s2: 'manual' }
  }), '');
});

test('SP izbor jedne drzave / republike i brisanje igraca', () => {
  assert.deepEqual(chooseSingleOwnership(template, 's2'), { s0: 'ai', s1: 'ai', s2: 0 });
  assert.deepEqual(chooseSingleOwnership(confederationTemplate, 's0m0'), {
    s0: 'ai', s0m0: 0, s0m1: 'ai', s1: 'ai'
  });
  assert.equal(listPlayableSlots(confederationTemplate).length, 4);
  assert.deepEqual(remapControlAfterRemoval({ s0: 0, s1: 1, s2: 2, s3: 'ai' }, 1, 'multiplayer'), {
    s0: 0, s1: 'ai', s2: 1, s3: 'ai'
  });
  assert.deepEqual(remapControlAfterRemoval({ s0: 0, s1: 1, s2: 2 }, 1, 'gm_multiplayer'), { s0: 0, s1: 0, s2: 1 });
});

test('payload za POST /api/simulations i brifing', () => {
  const wizard = {
    mode: 'multiplayer', template, players, control: { s0: 0, s1: 1, s2: 'ai' }, name: ' ', startYear: '1970'
  };
  assert.deepEqual(buildWizardPayload(wizard), {
    name: 'Westeros', startYear: 1970, mode: 'multiplayer', mapTemplateId: 'westeros',
    players: [{ name: 'Ana', color: '#111111' }, { name: 'Boris', color: '#222222' }],
    stateControl: { s0: 0, s1: 1, s2: 'ai' }
  });
  assert.equal(buildWizardPayload({ ...wizard, mode: 'gm', control: { s0: 'manual', s1: 'ai', s2: 'manual' } }).players, undefined);
  assert.deepEqual(summarizeControl(wizard).map((row) => row.owner), ['Ana', 'Boris']);
  assert.equal(validateWizardStep('briefing', { startYear: '0' }), 'Početna godina mora biti cijeli broj između 1 i 2500.');
  assert.equal(validateWizardStep('briefing', { startYear: '298' }), '');
});

test('KF i republika se ne smiju dati istom igracu', () => {
  assert.match(validateWizardStep('states', {
    mode: 'multiplayer',
    template: confederationTemplate,
    players,
    control: { s0: 0, s0m0: 0, s0m1: 'ai', s1: 1 }
  }), /njenim republikama upravljaju njihove vlade/);
});
