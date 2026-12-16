import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAP_EDITOR_STEPS,
  buildMapSavePayload,
  deriveMapName,
  describeDraftProblem,
  emptyMapDraft,
  isDraftDirty,
  templateToDraft
} from '../../frontend/src/utils/mapDraftUi.js';
import { describeMapAvailability, resolveMapActions, sortMapLibrary } from '../../frontend/src/utils/mapCatalogUi.js';
import { resolveCreationStateDraftsForSubmit } from '../../frontend/src/utils/simulationCreationUi.js';

// Editor mapa: nacrt <-> sablon i akcije biblioteke mapa (REQ-SW-585).
const PRESETS = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../src/presets/maps');
const readPreset = (id) => JSON.parse(fs.readFileSync(path.join(PRESETS, `${id}.json`), 'utf8'));

test('editor ima sedam koraka: drzave, raspored, gradovi, dekor, nacionalnosti, scenario, pregled', () => {
  assert.deepEqual(MAP_EDITOR_STEPS.map((step) => step.key), ['states', 'layout', 'cities', 'decor', 'nationalities', 'scenario', 'preview']);
});

test('otvorena mapa vraca drzave, boje, polozaje, gradove i dekor u nacrt', () => {
  const template = { ...readPreset('westeros'), decor: { seed: 'abc' } };
  template.states[0].cityCells = [7];
  const draft = templateToDraft(template);
  assert.equal(draft.name, 'Westeros');
  assert.equal(draft.startYear, '298');
  assert.equal(draft.seed, 'westeros-mainland');
  assert.equal(resolveCreationStateDraftsForSubmit(draft.states).length, 6, 'prazan red za novu drzavu se ne broji');
  assert.equal(draft.states[0].startingBudgetEur, '720000');
  assert.deepEqual(draft.anchors.s0, { x: 0.48, y: 0.12 });
  assert.deepEqual(draft.cityNames.s1, ['Stijena Casterly', 'Lannisport']);
  assert.deepEqual(draft.cityCells.s0, [7]);
  assert.equal(draft.colors.s5, '#c45c26');
  assert.deepEqual(draft.decor, { seed: 'abc' });
});

test('konfederacija: clanice dobijaju kljuceve s<i>m<j> i prazan red za novu clanicu', () => {
  const template = {
    id: 'probe-konf',
    name: 'Probe',
    suggestedStartYear: 2000,
    seed: 'probe',
    states: [
      { key: 's0', name: 'Samostalna', type: 'standard', startingBudgetEur: 100000, territoryKm2: 20000, color: '#111111', anchor: { x: 0.2, y: 0.2 }, cities: ['A'] },
      {
        key: 's1', name: 'Unija', type: 'confederation', startingBudgetEur: 50000, territoryKm2: 0, color: '#222222',
        memberStates: [
          { key: 's1m0', name: 'Sjever', startingBudgetEur: 80000, territoryKm2: 15000, contributionPercent: 10, color: '#333333', anchor: { x: 0.5, y: 0.3 }, cities: ['B'] },
          { key: 's1m1', name: 'Jug', startingBudgetEur: 70000, territoryKm2: 12000, contributionPercent: 10, color: '#444444', anchor: { x: 0.5, y: 0.7 }, cities: ['C'] }
        ]
      }
    ]
  };
  const index = template.states.findIndex((state) => state.type === 'confederation');
  assert.ok(index >= 0);
  const draft = templateToDraft(template);
  const members = template.states[index].memberStates;
  assert.equal(draft.states[index].memberStates.length, members.length + 1);
  assert.equal(draft.states[index].territoryKm2, '');
  assert.ok(Object.keys(draft.anchors).includes(`s${index}m0`));
});

test('tijelo za cuvanje nosi ime, opis, godinu, drzave sa bojama i raspored', () => {
  const draft = templateToDraft(readPreset('westeros'));
  const statesForSubmit = resolveCreationStateDraftsForSubmit(draft.states);
  const payload = buildMapSavePayload({
    name: ' Moja ', description: ' Opis ', startYear: '1990', statesForSubmit, colors: draft.colors, seed: draft.seed,
    anchors: draft.anchors, cityPlans: [{ key: 's0', cities: [{ name: 'A' }, { name: 'B' }] }],
    cityMarkers: [{ ownerKey: 's0', index: 1, cell: 9 }], decor: null
  });
  assert.equal(payload.name, 'Moja');
  assert.equal(payload.description, 'Opis');
  assert.equal(payload.states[1].color, '#c9a227');
  assert.deepEqual(payload.map.cityNames, { s0: ['A', 'B'] });
  assert.deepEqual(payload.map.cityCells.s0[1], 9);
  assert.equal(payload.map.seed, 'westeros-mainland');
});

test('prepreke za raspored i cuvanje, i nesacuvane izmjene', () => {
  const ok = { name: 'M', statesForSubmit: [{}, {}], detailsComplete: true, hasTerritory: true, duplicateCityName: null, mapReady: true };
  assert.equal(describeDraftProblem(ok), '');
  assert.match(describeDraftProblem({ ...ok, statesForSubmit: [{}] }), /dvije/);
  assert.match(describeDraftProblem({ ...ok, detailsComplete: false }), /Popuni/);
  assert.equal(describeDraftProblem({ ...ok, name: '', forStep: 'layout' }), '', 'za raspored ime mape nije potrebno');
  assert.match(describeDraftProblem({ ...ok, name: ' ' }), /ime/);
  assert.match(describeDraftProblem({ ...ok, duplicateCityName: 'Grad' }), /Grad/);
  assert.match(describeDraftProblem({ ...ok, mapReady: false }), /racuna/);
  const empty = emptyMapDraft();
  assert.equal(isDraftDirty({ signature: 'x', baseline: null, name: '', states: empty.states }), false);
  assert.equal(isDraftDirty({ signature: 'x', baseline: null, name: 'Nova', states: empty.states }), true);
  assert.equal(isDraftDirty({ signature: 'a', baseline: 'a', name: 'M', states: [] }), false);
  assert.equal(isDraftDirty({ signature: 'b', baseline: 'a', name: 'M', states: [] }), true);
});

test('biblioteka: svaka mapa se uredjuje, ugradjena kao osnova nove; brise se samo moja; moje mape prve', () => {
  // Ugradjena dostupna mapa se otvara kao osnova nove mape, a ugradjena u pripremi nema akcije.
  assert.deepEqual(resolveMapActions({ id: 'balkan-1950', source: 'builtin', comingSoon: false }), {
    canEdit: true,
    editLabel: 'Uredi kao novu',
    canDelete: false,
    canDuplicate: true,
    editPath: '/maps/balkan-1950/edit',
    newGameLabel: 'Nova igra',
    newGamePath: '/simulations/new?map=balkan-1950'
  });
  const upcoming = { id: 'balkan-1997', source: 'builtin', comingSoon: true };
  const upcomingActions = resolveMapActions(upcoming);
  assert.equal(upcomingActions.newGamePath, null);
  assert.equal(upcomingActions.editPath, null);
  assert.equal(upcomingActions.canDuplicate, false);
  assert.match(describeMapAvailability(upcoming), /scenario je u pripremi/);
  assert.equal(describeMapAvailability({ id: 'moja-3', source: 'custom' }), '');
  assert.equal(resolveMapActions({ id: 'moja-3', source: 'custom' }).editPath, '/maps/moja-3/edit');
  assert.equal(resolveMapActions({ id: 'moja-3', source: 'custom' }).editLabel, 'Uredi');
  assert.equal(resolveMapActions({ id: 'moja-3', source: 'custom' }).newGamePath, '/simulations/new?map=moja-3');
  assert.equal(deriveMapName('Westeros'), 'Westeros (izmjena)');
  assert.equal(deriveMapName('x'.repeat(90)).length, 80);
  const sorted = sortMapLibrary([
    { id: 'westeros', source: 'builtin' },
    { id: 'moja-1', source: 'custom', updatedAt: '2026-01-01 00:00:00' },
    { id: 'moja-2', source: 'custom', updatedAt: '2026-02-01 00:00:00' }
  ]);
  assert.deepEqual(sorted.map((map) => map.id), ['moja-2', 'moja-1', 'westeros']);
});
