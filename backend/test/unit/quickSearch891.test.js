import assert from 'node:assert/strict';
import test from 'node:test';
import { matchesSearch } from '../../../frontend/src/utils/searchText.js';
import { buildSearchIndex } from '../../../frontend/src/utils/quickSearch/quickSearchIndex.js';
import { describeResults, searchEntries } from '../../../frontend/src/utils/quickSearch/quickSearchMatch.js';
import { placeOf, resolveRecentEntries } from '../../../frontend/src/utils/quickSearch/recentPlaces.js';

// Brza pretraga cijele igre (REQ-SW-1440, Issue #891).
const OWN = 1;
const access = {
  ownsState: (id) => Number(id) === OWN, canOpenCity: (id) => Number(id) === OWN,
  cityHref: (simulationId, cityId) => `/simulations/${simulationId}/cities/${cityId}`
};
const simulation = {
  hasMap: true, states: [{ id: 1, name: 'Hrvatska' }, { id: 2, name: 'Srbija' }, { id: 3, name: 'Austrija' }, { id: 9, name: 'UN', isUnEntity: true }],
  armies: [{ id: 4, name: 'Prva armija', stateId: 1, stateName: 'Hrvatska' }, { id: 5, name: 'Prva garda', stateId: 2, stateName: 'Srbija' }]
};
const city = (id, name, stateId) => ({ id, name, stateId, stateName: simulation.states.find((state) => state.id === stateId).name });
const build = (extra = {}) => buildSearchIndex({
  simulationId: 7, isPlay: true, activeStateId: OWN, simulation, neighborIds: [2], access,
  cities: [city(11, 'Đakovo', 1), city(12, 'Niš', 2), city(13, 'Novi Sad', 2), city(14, 'Sadska', 3), city(15, 'Posada', 1), city(16, 'Sadovo', 2)],
  factories: [{ id: 21, name: 'Željezara Soko', cityId: 11, cityName: 'Đakovo', stateId: 1, stateName: 'Hrvatska', level: 3 },
    { id: 22, name: 'Željezara Galeb', cityId: 12, cityName: 'Niš', stateId: 2, stateName: 'Srbija', level: 2 }],
  units: [{ id: 31, name: '1. oklopna brigada', armyId: 4, armyName: 'Prva armija', stateId: 1 }, { id: 32, name: '1. oklopna divizija', armyId: 5, armyName: 'Prva garda', stateId: 2 }],
  ...extra
});
const entries = build();
const group = (query, key) => searchEntries(entries, query).find((row) => row.key === key);
const labels = (query, key) => (group(query, key)?.items ?? []).map((item) => item.label);

test('upis bez kvačica nalazi naziv, a đ se nalazi kao dj i kao d', () => {
  for (const query of ['Đakovo', 'djakovo', 'DAKOVO', ' đak ']) assert.deepEqual(labels(query, 'cities'), ['Đakovo'], query);
  assert.deepEqual(labels('nis', 'cities'), ['Niš']);
  assert.deepEqual(labels('zeljezara s', 'factories'), ['Željezara Soko']);
  assert.ok(matchesSearch('dakovo', 'Djakovo'));
  assert.ok(!matchesSearch('dakovo', 'Zagreb'));
});

test('početak naziva ide prije početka riječi, a ovaj prije sadržaja; unutar toga moje, susjed, ostalo', () => {
  assert.deepEqual(labels('sad', 'cities'), ['Sadovo', 'Sadska', 'Novi Sad', 'Posada']);
  assert.deepEqual(labels('željezara', 'factories'), ['Željezara Soko', 'Željezara Galeb']);
  assert.deepEqual(labels('nis', 'factories'), ['Željezara Galeb'], 'fabrika se nalazi i po gradu');
});

test('odredišta: svoje otvara dosije, tuđe registar, a tuđe vojske i jedinice se ne navode', () => {
  assert.equal(group('djak', 'cities').items[0].to, '/simulations/7/cities/11');
  assert.equal(group('nis', 'cities').items[0].to, '/simulations/7/cities?entry=12');
  assert.equal(group('soko', 'factories').items[0].to, '/simulations/7/cities/11?tab=factories&factory=21');
  assert.equal(group('galeb', 'factories').items[0].to, '/simulations/7/factories?scope=all&entry=22');
  assert.deepEqual(labels('prva', 'armies'), ['Prva armija', '1. oklopna brigada']);
  assert.deepEqual(labels('garda', 'armies'), []);
  assert.deepEqual(labels('divizija', 'armies'), []);
  assert.deepEqual(labels('UN', 'states'), []);
});

test('radnje samo vode na uobičajeni korak', () => {
  assert.equal(group('naruci', 'actions').items[0].to, '/simulations/7/market');
  assert.equal(group('zavrsi', 'actions').items[0].action, 'end-turn');
  assert.equal(group('podesavanja', 'actions').items[0].action, 'settings');
  const map = group('nis', 'actions').items[0];
  assert.deepEqual([map.label, map.to], ['Prikaži na mapi: Niš', '/simulations/7/map?selection=city-12']);
  assert.deepEqual(searchEntries(build({ simulation: { ...simulation, hasMap: false } }), 'nis').map((row) => row.key), ['cities', 'factories']);
});

test('ekrani prate meni igre, a u GM partiji registre', () => {
  assert.deepEqual(labels('nabavka', 'screens'), ['Nabavka']);
  const gm = searchEntries(build({ isPlay: false }), 'gradovi').find((row) => row.key === 'screens');
  assert.equal(gm.items[0].to, '/simulations/7/cities');
});

test('najviše pet po grupi, tačan broj rezultata i odziv ispod 100 ms uz 253 fabrike', () => {
  const factories = Array.from({ length: 253 }, (_, index) => ({ id: index + 1, name: `Fabrika čelika ${index}`, cityId: 11, cityName: 'Đakovo', stateId: index % 3 + 1, stateName: 'Država', level: 1 }));
  const units = Array.from({ length: 1000 }, (_, index) => ({ id: index + 1, name: `${index}. bataljon`, armyId: 4, armyName: 'Prva armija', stateId: 1 }));
  const large = build({ factories, units });
  const started = performance.now();
  const groups = searchEntries(large, 'fabrika');
  assert.ok(performance.now() - started < 100);
  const found = groups.find((row) => row.key === 'factories');
  assert.deepEqual([found.items.length, found.total], [5, 253]);
  assert.ok(found.items.every((item) => item.nearness === 0));
  assert.match(describeResults([found], 'fabrika'), /Rezultata: 253, prikazano 5\./);
  assert.equal(describeResults([], 'xyz'), 'Nema rezultata.');
});

test('posljednja mjesta: bez povratka i filtera, bez trenutnog i bez onoga što se više ne vidi', () => {
  assert.equal(placeOf('/simulations/7/cities/11?returnTo=%2Fx&tab=factories&factory=21&q=a'), '/simulations/7/cities/11?tab=factories&factory=21');
  const places = ['/simulations/7/cities/11', '/simulations/7/armies/5', '/simulations/7/states/2', '/simulations/7/market'];
  const recent = resolveRecentEntries(places, entries, '/simulations/7/states/2?returnTo=x');
  assert.deepEqual(recent.map((entry) => entry.label), ['Đakovo', 'Nabavka']);
});
