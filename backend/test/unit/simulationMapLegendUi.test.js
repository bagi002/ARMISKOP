import assert from 'node:assert/strict';
import test from 'node:test';
import { buildLegendEntries } from '../../../frontend/src/utils/simulationMapViewUi.js';

// Legenda Nacionalnosti prikazuje povrsinu u km2 (celije x cellKm2), istu mjeru kao prikaz Drzave (REQ-SW-1020).
test('legenda Nacionalnosti mnozi broj celija povrsinom celije', () => {
  const nationalities = [{ id: 1, name: 'Srbi', color: '#aa0000' }, { id: 2, name: 'Hrvati', color: '#0000aa' }, { id: 3, name: 'Bez celija' }];
  const counts = new Map([['n1', 957], ['n2', 3]]);
  const entries = buildLegendEntries([], 'nationalities', nationalities, counts, 100);
  assert.deepEqual(entries.map((entry) => [entry.key, entry.name, entry.km2]), [['n1', 'Srbi', 95700], ['n2', 'Hrvati', 300]]);
});

test('legenda Nacionalnosti bez cellKm2 (stara mapa) koristi podrazumijevanu povrsinu celije, bez NaN', () => {
  const nationalities = [{ id: 1, name: 'Srbi', color: '#aa0000' }];
  const counts = new Map([['n1', 4]]);
  for (const cellKm2 of [undefined, null, 0, 'x']) {
    const entries = buildLegendEntries([], 'nationalities', nationalities, counts, cellKm2);
    assert.deepEqual(entries.map((entry) => entry.km2), [400]);
  }
});

test('prikaz Drzave i dalje uzima territoryKm2', () => {
  const states = [
    { id: 1, name: 'Alfa', color: '#111111', territoryKm2: 95700, isConfederation: false, confederationName: null },
    { id: 2, name: 'Beta', color: '#222222', territoryKm2: 0, isConfederation: false, confederationName: null }
  ];
  const entries = buildLegendEntries(states, 'states', [], null, 100);
  assert.deepEqual(entries.map((entry) => [entry.key, entry.km2]), [['1', 95700]]);
});
