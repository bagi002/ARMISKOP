import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { resolveDraftObstacle } from '../../frontend/src/utils/mapDraftUi.js';
import {
  MAP_EDITOR_STEP_GROUPS,
  buildToolRail,
  describeSaveError,
  describeStartYearProblem,
  moveToolFocus,
  resolveEditorEscape,
  resolveObstacleAction,
  resolveSaveStatus
} from '../../frontend/src/utils/mapEditorUi.js';
import { React, loadFrontendModule, renderInRouter } from './frontendRenderHarness.js';

// REQ-SW-1060 / REQ-SW-1061: okvir editora mapa u Atlasu, alatna traka, paneli, stanja forme i potvrde.
const SRC = new URL('../../frontend/src/', import.meta.url);
const source = (path) => readFileSync(new URL(path, SRC), 'utf8');
const component = (name) => loadFrontendModule(new URL(`components/mapeditor/${name}.jsx`, SRC).pathname).default;
const h = React.createElement;

test('alatna traka: koraci u grupama slojevi mape, scenario i provjera, uz zaključavanje dok države nisu ispravne', () => {
  assert.deepEqual(MAP_EDITOR_STEP_GROUPS.flatMap((group) => group.steps), ['states', 'layout', 'cities', 'decor', 'nationalities', 'scenario', 'preview']);
  const open = buildToolRail('cities', '');
  assert.deepEqual(open.map((group) => group.label), ['Slojevi mape', 'Scenario', 'Provjera']);
  const cities = open[0].steps.find((step) => step.key === 'cities');
  assert.equal(cities.number, 3);
  assert.equal(cities.isActive, true);
  assert.ok(open.flatMap((group) => group.steps).every((step) => !step.isLocked));
  const locked = buildToolRail('states', 'Mapa mora imati najmanje dvije države.').flatMap((group) => group.steps);
  assert.deepEqual(locked.filter((step) => !step.isLocked).map((step) => step.key), ['states']);
});

test('tastatura u alatnoj traci: strelice kruže, Home i End idu na krajeve, zaključani koraci se preskaču', () => {
  assert.equal(moveToolFocus('states', 'ArrowDown'), 'layout');
  assert.equal(moveToolFocus('states', 'ArrowUp'), 'preview');
  assert.equal(moveToolFocus('preview', 'ArrowDown'), 'states');
  assert.equal(moveToolFocus('cities', 'Home'), 'states');
  assert.equal(moveToolFocus('cities', 'End'), 'preview');
  assert.equal(moveToolFocus('states', 'ArrowDown', 'Popuni države.'), 'states');
  assert.equal(moveToolFocus('states', 'Enter'), null, 'Enter ostaje dugmetu');
});

test('status čuvanja uvijek ima tekst, a ne samo boju', () => {
  assert.deepEqual(resolveSaveStatus({ isSaving: true, isDirty: true }), { kind: 'saving', tone: 'neutral', label: 'Čuvanje…' });
  assert.equal(resolveSaveStatus({ hasError: true, isDirty: true }).label, 'Čuvanje nije uspjelo');
  assert.equal(resolveSaveStatus({ isDirty: true, hasRecord: true }).label, 'Nesačuvane izmjene');
  assert.equal(resolveSaveStatus({ hasRecord: false }).label, 'Još nije sačuvana');
  assert.equal(resolveSaveStatus({ hasRecord: true }).label, 'Sačuvano');
});

test('Esc: dijalog ima prednost, polje prvo gubi fokus, držana tipka ne izlazi', () => {
  assert.equal(resolveEditorEscape({ isDialogOpen: true, isField: true }), 'pass');
  assert.equal(resolveEditorEscape({ isField: true }), 'blur');
  assert.equal(resolveEditorEscape({ isRepeat: true }), 'swallow');
  assert.equal(resolveEditorEscape({}), 'exit');
});

test('prepreke za čuvanje znaju gdje se ispravljaju, a greška servera čuva nacrt', () => {
  const ok = { name: 'M', statesForSubmit: [{}, {}], detailsComplete: true, hasTerritory: true, duplicateCityName: null, mapReady: true };
  assert.deepEqual(resolveDraftObstacle(ok), { message: '', target: null });
  assert.equal(resolveDraftObstacle({ ...ok, detailsComplete: false }).target, 'states');
  assert.equal(resolveDraftObstacle({ ...ok, duplicateCityName: 'Grad' }).target, 'cities');
  assert.match(resolveDraftObstacle({ ...ok, duplicateCityName: 'Grad' }).message, /„Grad“/);
  assert.equal(resolveDraftObstacle({ ...ok, name: ' ' }).target, 'name');
  assert.equal(resolveDraftObstacle({ ...ok, mapReady: false }).target, null);
  assert.deepEqual(resolveObstacleAction('cities'), { kind: 'step', key: 'cities', label: 'Otvori korak „Gradovi“' });
  assert.equal(resolveObstacleAction('name').kind, 'field');
  assert.equal(resolveObstacleAction(null), null);
  assert.equal(describeStartYearProblem('1960'), '');
  assert.match(describeStartYearProblem('0'), /cijeli broj između 1 i 2500/);
  assert.equal(describeStartYearProblem(''), '', 'prazna godina: backend uzima podrazumijevanu');
  assert.match(describeStartYearProblem('1960.5'), /cijeli broj/);
  assert.match(describeSaveError('Ime je zauzeto.'), /^Mapa nije sačuvana\. Ime je zauzeto\. Izmjene su i dalje ovdje/);
  assert.match(describeSaveError(''), /Server nije odgovorio/);
});

test('gornja traka: put do kataloga, naslov h1, status tekstom, Sačuvaj i Izađi sa prečicama', () => {
  const TopBar = component('MapEditorTopBar');
  const html = renderInRouter(h(TopBar, {
    title: 'Balkan 1960 (izmjena)', status: resolveSaveStatus({ isDirty: true }), isSaving: false,
    onSave() {}, onExit() {}, basedOn: 'Balkan 1960'
  }), '/maps/balkan-1950/edit');
  assert.match(html, /<a[^>]*href="\/maps"[^>]*>Scenariji<\/a>/);
  assert.match(html, /aria-current="page">Editor mapa/);
  assert.match(html, /<h1[^>]*>Balkan 1960 \(izmjena\)<\/h1>/);
  assert.match(html, /role="status"[^>]*>.*Nesačuvane izmjene/);
  assert.match(html, /Zasnovano na „Balkan 1960“/);
  assert.match(html, /Sačuvaj kao novu<kbd class="ui-shortcut">Ctrl\+S<\/kbd>/);
  assert.match(html, /Izađi<kbd class="ui-shortcut">Esc<\/kbd>/);
  const busy = renderInRouter(h(TopBar, { title: 'M', status: resolveSaveStatus({ isSaving: true }), isSaving: true, onSave() {}, onExit() {} }));
  assert.match(busy, /aria-busy="true"[^>]*>.*Čuvanje…/);
});

test('alatna traka se renderuje kao navigacija sa grupama, jednim fokusiranim korakom i vidljivim razlogom zaključavanja', () => {
  const Rail = component('MapEditorToolRail');
  const html = renderInRouter(h(Rail, { stepKey: 'states', onSelect() {}, lockedReason: 'Mapa mora imati najmanje dvije države.' }));
  assert.match(html, /<nav[^>]*aria-label="Alati editora"/);
  assert.equal((html.match(/role="group"/g) ?? []).length, 3);
  assert.equal((html.match(/tabindex="0"/g) ?? []).length, 1);
  assert.match(html, /aria-current="step"/);
  assert.equal((html.match(/disabled=""/g) ?? []).length, 6);
  assert.match(html, /id="me-tools-locked"[^>]*>.*Ostali koraci se otvaraju kad države budu ispravne/);
});

test('poruka čuvanja: prepreka nudi put do koraka, uspjeh nema alarm', () => {
  const Notice = component('MapEditorNotice');
  const blocked = renderInRouter(h(Notice, { notice: { type: 'error', text: 'Dva grada…', kind: 'obstacle', target: 'cities' }, onAction() {}, onDismiss() {} }));
  assert.match(blocked, /aria-live="polite"/);
  assert.match(blocked, /role="alert"/);
  assert.match(blocked, /Otvori korak „Gradovi“/);
  const saved = renderInRouter(h(Notice, { notice: { type: 'success', text: 'Mapa „M“ je sačuvana.', kind: 'save', target: null }, onAction() {}, onDismiss() {} }));
  assert.doesNotMatch(saved, /role="alert"/);
  assert.match(saved, /Mapa „M“ je sačuvana\./);
  assert.match(renderInRouter(h(Notice, { notice: { type: '', text: '' }, onAction() {}, onDismiss() {} })), /^<div class="me-notice-slot" aria-live="polite"><\/div>$/);
});

test('panel svojstava: labele, pomoć i greška uz polje, prva prepreka sa putem do koraka', () => {
  const Properties = component('MapEditorProperties');
  const draft = {
    name: '', setName() {}, description: 'Opis', setDescription() {}, startYear: '0', setStartYear() {},
    entries: [{ key: 's0', km2: 1000 }], statesForSubmit: [{}, {}], cityMarkers: [],
    problem: 'Dva grada ne mogu imati isto ime („A“).', problemTarget: 'cities'
  };
  const html = renderInRouter(h(Properties, { draft, yearProblem: describeStartYearProblem('0'), fieldRefs: { current: {} }, showNameError: true, onOpenStep() {} }));
  assert.match(html, /Ime mape<span class="ui-field-required"> \(obavezno\)/);
  assert.match(html, /aria-invalid="true"[^>]*name="map-name"|name="map-name"[^>]*aria-invalid="true"/);
  assert.match(html, /Upiši ime mape/);
  assert.match(html, /Početna godina mora biti cijeli broj/);
  assert.match(html, /Prije čuvanja:/);
  const ready = renderInRouter(h(Properties, { draft: { ...draft, name: 'M', startYear: '1960', problem: '', problemTarget: null }, yearProblem: '', fieldRefs: { current: {} }, showNameError: false, onOpenStep() {} }));
  assert.match(ready, /Mapa je spremna za čuvanje\./);
  assert.doesNotMatch(ready, /aria-invalid/);
});

test('rute kataloga i editora ostaju iste, a stilovi editora koriste samo --ui-* tokene', () => {
  const app = source('App.jsx');
  assert.match(app, /path="\/maps\/new" element={<MapEditorPage \/>}/);
  assert.match(app, /path="\/maps\/:mapId\/edit" element={<MapEditorPage \/>}/);
  assert.match(source('components/home/MapsScreen.jsx'), /to="\/maps\/new"/);
  for (const file of ['styles/map-editor.css', 'styles/map-editor-panels.css', 'styles/map-editor-geography.css']) {
    assert.doesNotMatch(source(file), /#[0-9a-fA-F]{3,8}\b|rgba?\(/, `${file} nema tvrdih boja`);
    assert.doesNotMatch(source(file), /border-left:\s*3px/, `${file} nema bočne trake izbora`);
  }
  assert.match(source('styles/global.css'), /@import '\.\/map-editor-panels\.css';/);
  assert.match(source('hooks/useMapEditorKeys.js'), /beforeunload/);
  assert.match(source('pages/MapEditorPage.jsx'), /onRetry={record\.retry}/);
});
