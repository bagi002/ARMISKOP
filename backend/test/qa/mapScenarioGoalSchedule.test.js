import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import {
  addGoalBand, addStateGoal, listGoalBands, listStateGoals, removeGoalBand, updateGoalBand, updateStateGoal
} from '../../../frontend/src/utils/mapScenarioGoalsUi.js';
import { renameInGoalEntry } from '../../../frontend/src/utils/mapScenarioGoalRename.js';

// REQ-SW-704 u editoru: zapis sa rasporedom se cita, mijenja i nikad ne gubi raspored.
const SCHEDULED = {
  stateGoals: {
    'NR Hrvatska': {
      goals: [{ kind: 'status_quo', priority: 1, params: {} }],
      goalSchedule: [
        { fromYear: 1960, toYear: 1979, goals: [{ kind: 'status_quo', priority: 1, params: {} }] },
        { fromYear: 1980, goals: [{ kind: 'independence', priority: 1, params: { confederationName: 'FNR Jugoslavija' } }] }
      ]
    }
  }
};

test('ciljevi sa rasporedom se vide i izmjena ne brise raspored', () => {
  assert.equal(listStateGoals(SCHEDULED, 'NR Hrvatska').length, 1);
  assert.equal(listGoalBands(SCHEDULED, 'NR Hrvatska').length, 2);
  assert.equal(listStateGoals(SCHEDULED, 'NR Hrvatska', 1)[0].kind, 'independence');
  const added = addStateGoal(SCHEDULED, 'NR Hrvatska');
  assert.equal(listGoalBands(added, 'NR Hrvatska').length, 2, 'dodavanje osnovnog cilja cuva raspored');
  const inBand = updateStateGoal(SCHEDULED, 'NR Hrvatska', 0, { priority: 2 }, 1);
  assert.equal(listStateGoals(inBand, 'NR Hrvatska', 1)[0].priority, 2);
  assert.equal(listStateGoals(inBand, 'NR Hrvatska')[0].priority, 1);
});

test('periodi: dodavanje nastavlja posle zadnjeg, izmjena i brisanje vracaju listu kada nema perioda', () => {
  const more = addGoalBand(SCHEDULED, 'NR Hrvatska', 1960);
  const bands = listGoalBands(more, 'NR Hrvatska');
  assert.equal(bands[1].toYear, 1989);
  assert.equal(bands[2].fromYear, 1990);
  assert.equal(bands[2].goals[0].kind, 'independence');
  assert.equal(listGoalBands(updateGoalBand(more, 'NR Hrvatska', 2, { note: 'Izlazak' }), 'NR Hrvatska')[2].note, 'Izlazak');
  const plain = removeGoalBand(removeGoalBand(SCHEDULED, 'NR Hrvatska', 0), 'NR Hrvatska', 0);
  assert.ok(Array.isArray(plain.stateGoals['NR Hrvatska']));
});

test('preimenovanje drzave mijenja cilj i domacina u oba formata', () => {
  const entry = { goals: [], goalSchedule: [{ fromYear: 1990, goals: [{ kind: 'form_state', priority: 1, params: { hostStateName: 'NR Hrvatska' } }] }] };
  assert.equal(renameInGoalEntry(entry, 'NR Hrvatska', 'Hrvatska').goalSchedule[0].goals[0].params.hostStateName, 'Hrvatska');
  assert.equal(renameInGoalEntry([{ kind: 'unify_with', priority: 1, params: { stateName: 'A' } }], 'A', 'B')[0].params.stateName, 'B');
});

test('kartica ciljeva prikazuje periode rasporeda', () => {
  const Card = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/mapeditor/MapEditorScenarioGoalsCard.jsx', import.meta.url))).default;
  const draft = { statesForSubmit: [], states: [], startYear: '1960' };
  const html = renderInRouter(React.createElement(Card, { target: { name: 'NR Hrvatska' }, draft, scenario: SCHEDULED, onScenarioChange() {} }));
  assert.match(html, /Raspored: 2 perioda/);
  assert.match(html, /1960–1979\./);
  assert.match(html, /od 1980\./);
  assert.doesNotMatch(html, /ghost-button/);
});

test('kartica Promjena imena: dodavanje, prazno polje brise kljuc, prikaz dogadjaja (REQ-SW-709)', async () => {
  const { addNameChange, updateNameChange, listNameChanges } = await import('../../../frontend/src/utils/mapScenarioNamesUi.js');
  let scenario = addNameChange({}, 'NR Hrvatska', 1960);
  assert.deepEqual(listNameChanges(scenario, 'NR Hrvatska'), [{ fromYear: 1961, name: '' }]);
  scenario = updateNameChange(scenario, 'NR Hrvatska', 0, { name: 'SR Hrvatska', fromYear: '' });
  scenario = updateNameChange(scenario, 'NR Hrvatska', 0, { event: 'independence' });
  assert.deepEqual(listNameChanges(scenario, 'NR Hrvatska'), [{ name: 'SR Hrvatska', event: 'independence' }]);
  const Card = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/mapeditor/MapEditorScenarioNamesCard.jsx', import.meta.url))).default;
  const html = renderInRouter(React.createElement(Card, { target: { name: 'NR Hrvatska' }, scenario, startYear: '1960', onScenarioChange() {} }));
  assert.match(html, /Izlazak iz konfederacije/);
  assert.match(html, /Dodaj promjenu imena/);
});
