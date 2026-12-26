import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// Statičko renderovanje komponenti, bez aplikacije, HTTP servera ili baze.
const component = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/components/${name}.jsx`, import.meta.url))).default;
const render = (name, props, location) => renderInRouter(React.createElement(component(name), props), location);
const state = { id: 1, population: 200, employed: 100, unemployed: 100, budget: 1000000, budgetPots: { industry: 0 },
  factoryXpDecay: 10, canManage: true, canChangeCapital: true };
const city = { id: 1, stateId: 1, name: 'Grad A', population: 200, infrastructure: 50, factoryCount: 1,
  factoryLevelTotal: 2, unemploymentPercent: 50, lastChange: 0, isCapital: false, isOccupied: false };
const factory = { id: 1, stateId: 1, cityId: 1, name: 'Fabrika A', cityName: 'Grad A', level: 2, xp: 100,
  progressPercent: 40, xpIntoLevel: 40, xpForNextLevel: 100, xpToNextLevel: 60, xpDecay: 10,
  workers: 100, capacity: 100, profit: 200, plannedProfit: 200, staffingPercent: 100, dropsNextTurn: true };
const record = { state, cities: [city], factories: [factory], limits: { maxFactoryXpPerAction: 1000, maxInfrastructurePointsPerAction: 25 } };
const manage = { busyAction: '', onInvestFactories() {}, onInvestInfrastructure() {}, onChangeCapital() {}, onRefresh() {} };

test('Narod ima pokazatelje i putanju za univerzitet; bez gradova prikazuje prazno stanje', () => {
  const html = render('state/StatePeopleTab', { simulationId: 1, record }, '/simulations/1/states/1?tab=people&universityCity=1');
  for (const label of ['Stanovnici', 'Zaposlenost', 'Indeks znanja', 'BDP po stanovniku', 'Odluke', 'Otvori univerzitet']) assert.ok(html.includes(label), label);
  assert.match(html, /href="\/simulations\/1\/cities\/1\?from=%2Fsimulations%2F1%2Fstates%2F1%3Ftab%3Dpeople%26universityCity%3D1&amp;tab=universities"/);
  const empty = render('state/StatePeopleTab', { simulationId: 1, record: { ...record, cities: [] } });
  assert.match(empty, /Nema dostupnog grada/);
  assert.doesNotMatch(empty, /href=.*tab=universities/);
});

test('Komandni Narod prikazuje izvještaje i čuva izbor na staroj adresi education', () => {
  const education = {
    engineerCount: 2, employedCount: 1, universityCount: 1, upkeepPerTurn: 300, bySkill: { rationalization: 2 },
    knowledge: { index: 10, worldAverage: 40, ratio: 0.25, rank: 4, rankedCount: 6, universityCount: 1, universityLevels: 1, engineerCount: 2, engineerLevels: 4, isRisk: true },
    gdp: { isRisk: true, gdpPerCapita: 20, threshold: 40, worldGdpPerCapita: 53 },
    history: [{ turnNumber: 2, graduates: 1, immigrants: 0, retirements: 0, emigrants: 1 }]
  };
  const available = { ...city, id: 3, name: 'Drugi grad', universityCount: 2, universityLevelTotal: 5, unemploymentPercent: 32 };
  const props = { simulationId: 1, desk: true, record: { ...record, education, cities: [city, available] } };
  const html = render('state/StatePeopleTab', props, '/simulations/1/states/1?tab=education&universityCity=3');
  assert.match(html, /Rizik odliva mozgova/);
  assert.match(html, /BDP prag \(75%\)/);
  assert.match(html, /Znanje prag \(50%\)/);
  assert.match(html, /Gradovi države \(2\)/);
  assert.match(html, /Drugi grad<\/a><\/h4>/);
  assert.match(html, /Izgradi univerzitet · 300\.000 EUR/);
  assert.match(html, /Univerziteti grada \(2\)/);
  assert.match(html, /Priliv i odliv inženjera po potezu/);
  assert.match(html, /Priliv \(diplomci \+ doselili\)/);
  assert.match(html, /neto <strong>0<\/strong>/);
  assert.match(html, /Inženjeri države/);
  assert.match(html, /cities\/3\?from=[^"]+tab%3Dpeople%26universityCity%3D3&amp;tab=universities/);
  const occupied = render('state/StatePeopleTab', { ...props, record: { ...props.record, cities: [{ ...city, isOccupied: true }] } });
  assert.match(occupied, /Grad je okupiran\. Univerzitet se može graditi tek kad okupacija prestane\./);
  assert.doesNotMatch(occupied, /university=new/);
});

test('Gradovi: pločica ima zasebnu vezu i akciju glavnog grada; okupacija blokira akciju', () => {
  const props = { simulationId: 1, cities: [city], state, onChangeCapital() {} };
  const html = render('state/StateCitiesDirectory', props, '/simulations/1/states/1?tab=cities&sort=name');
  assert.match(html, /Proglasi glavnim gradom/);
  assert.match(html, /from=%2Fsimulations%2F1%2Fstates%2F1%3Ftab%3Dcities%26sort%3Dname/);
  const occupied = render('state/StateCitiesDirectory', { ...props, cities: [{ ...city, isOccupied: true }] });
  assert.doesNotMatch(occupied, /Proglasi glavnim gradom/);
  assert.match(occupied, /okupiran/);
});

test('Gradovi: kolona Univerzitet, filteri i minimalni nivo univerziteta (REQ-SW-1345, #848)', () => {
  const cities = [
    { ...city, id: 1, name: 'Beograd', universityCount: 2, universityLevelTotal: 5 },
    { ...city, id: 2, name: 'Niš', universityCount: 1, universityLevelTotal: 2 },
    { ...city, id: 3, name: 'Subotica', universityCount: 0, universityLevelTotal: 0 }
  ];
  const tableHtml = render('state/StateCitiesDirectory', { simulationId: 1, cities, state, desk: true }, '/simulations/1/states/1?tab=cities');
  assert.match(tableHtml, /Univerzitet/);
  assert.match(tableHtml, /2 · nv\. 5/);
  assert.match(tableHtml, /nv\. 2/);
  assert.match(tableHtml, /Sa univerzitetom/);
  assert.match(tableHtml, /Bez univerziteta/);
  assert.match(tableHtml, /Minimalni nivo univerziteta/);

  const withUni = render('state/StateCitiesDirectory', { simulationId: 1, cities, state, desk: true }, '/simulations/1/states/1?tab=cities&filter=university');
  assert.match(withUni, /Beograd/);
  assert.match(withUni, /Niš/);
  assert.doesNotMatch(withUni, /Subotica/);

  const withoutUni = render('state/StateCitiesDirectory', { simulationId: 1, cities, state, desk: true }, '/simulations/1/states/1?tab=cities&filter=no_university');
  assert.match(withoutUni, /Subotica/);
  assert.doesNotMatch(withoutUni, /Beograd/);

  const minLevel = render('state/StateCitiesDirectory', { simulationId: 1, cities, state, desk: true }, '/simulations/1/states/1?tab=cities&uniLevel=3');
  assert.match(minLevel, /Beograd/);
  assert.doesNotMatch(minLevel, /Niš/);
  assert.doesNotMatch(minLevel, /Subotica/);
});

test('Fabrike: cijena i namjenska kasa stoje iznad XP i pada; prazna kasa blokira ulaganje i uz bogatu riznicu', () => {
  const html = render('state/StateFactoriesTab', { simulationId: 1, record, manage });
  assert.ok(html.indexOf('Odluke') < html.indexOf('Izvještaj'));
  assert.match(html, /nedovoljno budžeta/);
  assert.match(html, /disabled=""[^>]*>[^<]*Uloži u sve fabrike/);
  assert.match(html, /Pada nivo/);
  assert.match(html, /factory-xp-meter/);
  assert.match(html, /<table/);
});

test('Vojske: popuna, aktivni i rezervni vojnici, bitke i link; prazne vojske imaju poruku', () => {
  const html = render('state/StateArmyCard', { simulationId: 1, army: { id: 7, name: 'Armija',
    soldiers: 50, activeSoldiers: 40, formationSoldiers: 10, points: 400 }, detail: { readiness: 50, activeBattleCount: 2 }, canOpen: true });
  assert.match(html, /Popuna puškom: 50%/);
  assert.match(html, /U bitci · 2/);
  assert.match(html, /href="\/simulations\/1\/armies\/7"/);
  assert.match(render('state/StateArmyCards', { simulationId: 1, armies: [] }), /Nema vojski/);
});

test('Odnosi: traka pokriva -100 do 100, samo aktivni sporazumi, akcije samo vlasniku', () => {
  const props = { simulationId: 1, stateId: 1, relations: [{ stateId: 2, name: 'B', value: -75 }],
    treaties: [{ id: 1, kind: 'alliance', status: 'active', stateAId: 1, stateBId: 2 },
      { id: 2, kind: 'trade', status: 'ended', stateAId: 1, stateBId: 2 }], canAct: true, onAction() {} };
  const html = render('diplomacy/StateRelationsDirectory', props);
  assert.match(html, /aria-valuemin="-100" aria-valuemax="100" aria-valuenow="-75"/);
  assert.match(html, /scaleX\(-0.75\)/, 'traka od sredine ulijevo');
  assert.match(html, /Savez/);
  assert.doesNotMatch(html, /Trgovinski/);
  assert.match(html, /Ponudi sporazum/);
  assert.doesNotMatch(render('diplomacy/StateRelationsDirectory', { ...props, canAct: false }), /Ponudi sporazum/);
});

test('Diplomatska forma bira primaoca iz reda i čuva postojeći podrazumijevani izbor', () => {
  const props = { stateId: 1, states: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }, { id: 3, name: 'C' }], initialTargetId: 3 };
  for (const name of ['TreatyOfferForm', 'UltimatumForm']) {
    assert.match(render(`diplomacy/${name}`, props), /value="3" selected="">C/);
    assert.match(render(`diplomacy/${name}`, { ...props, initialTargetId: undefined }), /value="2" selected="">B/);
  }
});

test('nedostupni vojni detalji ne prikazuju lazno Van bitke ili nultu popunu', () => {
  const props = { simulationId: 1, army: { id: 7, name: 'Armija', points: 100, activeSoldiers: 20, formationSoldiers: 0 }, canOpen: true };
  assert.match(render('state/StateArmyCard', props), /Učitavanje popune i bitaka/);
  const failed = render('state/StateArmyCard', { ...props, detail: { error: 'Greška' } });
  assert.match(failed, /Detalji nisu dostupni/);
  assert.doesNotMatch(failed, /Van bitke|Popuna puškom: 0%/);
});
