import test from 'node:test';
import assert from 'node:assert/strict';
import { mapReturnHref, readMapContext, resolveMapReturnPath, restoreMapSelection, writeMapContext } from '../../../frontend/src/utils/mapReturnContext.js';
import { buildCityPanel, buildStatePanel, formatMapInfo, resolveEscapeAction, resolveMapSelection } from '../../../frontend/src/utils/mapScreenUi.js';

// Mapa kao glavni ekran: paneli drzave i grada i Esc (REQ-SW-586).
const STATES = [
  { id: 1, name: 'Alfa', color: '#112233', territoryKm2: 30000 },
  { id: 2, name: 'Konf', color: '#445566', isConfederation: true, territoryKm2: 0 },
  { id: 3, name: 'Clan', color: '#778899', confederationId: 2, confederationName: 'Konf', territoryKm2: 20000 }
];
const CITIES = [
  { id: 10, name: 'Alfagrad', stateId: 1, population: 120000, isCapital: true },
  { id: 11, name: 'Selo', stateId: 1, population: 4000 },
  { id: 12, name: 'Clangrad', stateId: 3, population: 50000, isCapital: true }
];

test('klik na drzavu ili grad otvara panel; jedinice, bitke i prazno ne', () => {
  assert.deepEqual(resolveMapSelection({ kind: 'state', stateKey: 1 }), { kind: 'state', key: 'state-1', stateKey: '1' });
  assert.equal(resolveMapSelection({ kind: 'city', city: CITIES[0] }).key, 'city-10');
  assert.equal(resolveMapSelection({ kind: 'battle', battle: {} }), null);
  assert.equal(resolveMapSelection(null), null);
});

test('Esc zatvara od najuzeg: meni, cilj, baza, jedinice, panel; inace ide ljusci', () => {
  const all = { hasMenu: true, hasPendingOrder: true, isAirBaseActive: true, hasUnitSelection: true, hasSelection: true };
  assert.equal(resolveEscapeAction(all), 'menu');
  assert.equal(resolveEscapeAction({ ...all, hasMenu: false }), 'pending');
  assert.equal(resolveEscapeAction({ hasUnitSelection: true, hasSelection: true }), 'units');
  assert.equal(resolveEscapeAction({ hasSelection: true }), 'selection');
  assert.equal(resolveEscapeAction({}), null);
});

test('panel drzave: povrsina, gradovi; link i za tudju (diplomatski pregled, REQ-SW-615)', () => {
  const own = buildStatePanel({ stateKey: '1', states: STATES, legend: [{ key: '1', km2: 30000 }], cities: CITIES, simulationId: 5 });
  assert.equal(own.title, 'Alfa');
  assert.equal(own.facts.find((fact) => fact.label === 'Gradovi').value, '2');
  assert.equal(own.facts.find((fact) => fact.label === 'Glavni grad').value, 'Alfagrad');
  assert.equal(own.to, '/simulations/5/states/1');
  const confederation = buildStatePanel({ stateKey: 2, states: STATES, legend: [], cities: CITIES, simulationId: 5, ownsState: () => false });
  assert.equal(confederation.eyebrow, 'Konfederacija');
  assert.equal(confederation.facts.find((fact) => fact.label === 'Gradovi').value, '1');
  assert.equal(confederation.to, '/simulations/5/states/2');
  assert.equal(confederation.isOwned, false);
  assert.match(buildStatePanel({ stateKey: 3, states: STATES, cities: CITIES, simulationId: 5 }).eyebrow, /Članica · Konf/);
  assert.equal(buildStatePanel({ stateKey: 99, states: STATES }), null);
});

test('panel grada: stanovnici i drzava; "Otvori grad" samo vlasniku', () => {
  const panel = buildCityPanel({ city: CITIES[0], states: STATES, simulationId: 5 });
  assert.equal(panel.eyebrow, 'Glavni grad');
  assert.equal(panel.facts.find((fact) => fact.label === 'Država').value, 'Alfa');
  assert.equal(panel.to, '/simulations/5/cities/10');
  assert.equal(buildCityPanel({ city: CITIES[1], states: STATES, simulationId: 5, ownsState: () => false }).to, null);
  assert.equal(buildCityPanel({ city: null }), null);
  assert.match(formatMapInfo({ landCells: [1, 2, 3], cellKm2: 100 }), /^3 ćelija · 100 km² po ćeliji$/);
});

test('povratak na mapu prenosi izbor, sloj, vidljivost i pribliznu kameru', () => {
  const selection = { kind: 'city', key: 'city-13' };
  const next = writeMapContext(new URLSearchParams('unit=7'), {
    selection,
    view: { mode: 'confederations', areCitiesVisible: true, areUnitsVisible: false },
    camera: { cx: 12.6, cy: 19.8, zoomRatio: 3.2 }
  });
  const href = mapReturnHref(41, next);
  const detailParams = new URLSearchParams({ from: href });
  assert.equal(resolveMapReturnPath(detailParams, 41), href);
  assert.equal(resolveMapReturnPath(detailParams, 42), null);
  assert.equal(resolveMapReturnPath(new URLSearchParams({ from: '//example.org/simulations/41/map?selection=city-13' }), 41), null);
  assert.equal(next.has('unit'), false);
  assert.deepEqual(readMapContext(next), {
    selection: { kind: 'city', id: '13' }, mode: 'confederations', areCitiesVisible: true, areUnitsVisible: false, unitBranch: 'all',
    camera: { cx: 12.6, cy: 19.8, zoomRatio: 3.2 }
  });
  assert.equal(writeMapContext(next, { selection: null }).toString(), '');
});

test('mapa vraca samo entitet iz trenutno dostupne scene', () => {
  const city = { id: 13, name: 'Grad' };
  const scene = { cities: [city], states: [{ key: '4' }, { key: 'n4' }] };
  assert.equal(restoreMapSelection({ kind: 'city', id: '13' }, scene, true).city, city);
  assert.equal(restoreMapSelection({ kind: 'city', id: '13' }, scene, false), null);
  assert.equal(restoreMapSelection({ kind: 'city', id: '12' }, scene, true), null);
  assert.equal(restoreMapSelection({ kind: 'state', id: '4' }, scene, true).stateKey, '4');
  assert.equal(restoreMapSelection({ kind: 'state', id: '5' }, scene, true), null);
  assert.equal(readMapContext(new URLSearchParams('selection=state-n4&camera=1,1,-4')).camera, null);
});
