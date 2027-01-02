import assert from 'node:assert/strict';
import test from 'node:test';
import { posljednjiEur } from '../../../tools/mjerac-ekonomije/posljednjiEur.mjs';
import { createFactoryPlaces } from '../../../shared/education/workplace/factoryWorkplace.js';
import {
  REASON_SOURCES, describeTrend, isFalling, isNewWarning, planAppointments, resolveWarning
} from '../../../shared/government/index.js';
import { buildOffer, goodAmount, lastEuroValue } from '../../../shared/government/offers/index.js';
import { createDevelopmentPlaces } from '../../../shared/education/workplace/developmentWorkplace.js';
import { engineerSlots } from '../../../shared/government/offers/educationOffer.js';
import { promiseOf } from '../../../shared/government/offers/index.js';
import { resolveWorkplaceValue } from '../../../shared/government/workplaceValuePolicy.js';

// REQ-SW-1665..1669 (Issue #1184): vrijednost posljednjeg EUR, upozorenje i cijena odlaska inženjera u vladu.
const offer = (...steps) => buildOffer(steps.map(([cost, value]) => ({ cost, value, what: 'x' })));

test('posljednji EUR je najslabije kupljeno kad se ulozi sav novac iz obje ponude (REQ-SW-1665)', () => {
  const industry = offer([100, 300], [100, 50]);
  const education = offer([100, 200]);
  assert.equal(lastEuroValue([industry, education], 200), 2);
  assert.equal(lastEuroValue([industry, education], 300), 0.5);
  assert.equal(lastEuroValue([industry, education], 1000), 0, 'preostali novac se nema u sta uloziti');
  assert.equal(goodAmount([industry, education]), 200);
  // Isti racun kao mjerac (#1178).
  const steps = [...industry.steps, ...education.steps];
  assert.equal(lastEuroValue([industry, education], 300), posljednjiEur(steps, 300).vrijednost);
});

test('pad tri godine zaredom trazi cetiri mjerenja (REQ-SW-1667)', () => {
  assert.equal(isFalling([0.5, 0.4, 0.3]), false);
  assert.equal(isFalling([0.6, 0.5, 0.4, 0.3]), true);
  assert.equal(isFalling([0.6, 0.5, 0.5, 0.3]), false);
});

test('upozorenje: pola budzeta za razvoj, razlog i bez ponavljanja (REQ-SW-1667)', () => {
  const context = { values: [1], goodAmount: 40, developmentMoney: 100, schoolingPays: true };
  const warning = resolveWarning(context);
  assert.deepEqual(warning.triggers, ['few_offers']);
  assert.deepEqual(warning.reasons.map((reason) => reason.key), ['schooling']);
  assert.equal(resolveWarning({ ...context, goodAmount: 50 }), null);
  assert.equal(isNewWarning(warning, null), true);
  assert.equal(isNewWarning(warning, warning), false);
  const extra = [...REASON_SOURCES, { key: 'branch', applies: () => true, text: 'Nova grana.', target: 'schooling' }];
  assert.equal(isNewWarning(resolveWarning(context, extra), warning), true, 'novi razlog se javlja');
});

test('kretanje se kaze obicnim rijecima', () => {
  assert.equal(describeTrend([0.5]), 'Ovo je prvo mjerenje, pa kretanje još nije poznato.');
  assert.equal(describeTrend([0.5, 0.4, 0.3]), 'Pada 2 godine zaredom.');
  assert.equal(describeTrend([0.3, 0.4]), 'Raste prema prošloj godini.');
});

test('vrijednost na mjestu dolazi iz modela radnog mjesta (REQ-SW-1669)', () => {
  const places = createFactoryPlaces(
    [{ id: 1, cityId: 1, stateId: 1, level: 4, xp: 600 }], new Map([[1, { population: 5000 }]])
  );
  const board = { places: new Map(places.map((place) => [place.key, place])), levelSumsOf: () => ({ productivity: 8 }) };
  assert.ok(resolveWorkplaceValue({ factoryId: 1, skill: 'productivity', level: 8 }, board) > 0);
  assert.equal(resolveWorkplaceValue({ factoryId: null, skill: 'productivity', level: 8 }, board), 0);
});

const candidate = (id, level, workValue) => ({ id, name: `K${id}`, level, perkKey: null, perkXp: 0, workValue });
const appoint = (candidates) => planAppointments({ posts: [], candidates, turnNumber: 10 }, { fillEmpty: true })
  .actions[0].engineerId;

test('izbor ministra oduzima ono sto kandidat donosi na svom mjestu (REQ-SW-308)', () => {
  assert.equal(appoint([candidate(1, 10, 900), candidate(2, 10, 0)]), 2, 'jednako dobar a slobodan ide u vladu');
  assert.equal(appoint([candidate(1, 20, 900), candidate(2, 2, 0)]), 1, 'mnogo bolji ide i kad vrijedi na svom mjestu');
});

test('prazna mjesta u kompaniji i fabrici do limita traze skolovanje (REQ-SW-1623)', () => {
  const city = { population: 50000, factories: [{ level: 2, engineerCount: 3, xp: 200, xpPointCost: 200 }] };
  const count = (entry) => engineerSlots([entry], false).reduce((sum, list) => sum + list.length, 0);
  assert.equal(count(city), 0, 'fabrika preko limita 1 + nivo nema mjesta');
  const company = { typeKey: 'design_bureau', level: 1, engineers: [{ level: 3 }] };
  assert.equal(count({ ...city, computing: 1, developmentCompanies: [company] }), 4);
});

test('razlozi: prazna mjesta, nova grana i nova vrsta kompanije, svaki sa svojim ekranom (REQ-SW-1667)', () => {
  const context = { values: [1], goodAmount: 0, developmentMoney: 100, schoolingPays: true };
  const warning = resolveWarning({
    ...context, emptyPlaces: 2, waiting: 2, missingBranches: ['Računarstvo'], missingCompanyTypes: ['Projektni biro']
  });
  assert.deepEqual(warning.reasons.map(({ key, target }) => [key, target]), [
    ['branch', 'science'], ['company_type', 'industry'], ['schooling', 'schooling']
  ]);
  const empty = resolveWarning({
    ...context, emptyPlaces: 7, waiting: 2, missingBranches: ['Računarstvo'], missingCompanyTypes: ['Projektni biro']
  });
  assert.deepEqual(empty.reasons.map(({ key }) => key), ['empty_places'], 'prazna mjesta traze skolovanje, ne nova mjesta');
  assert.ok(empty.reasons[0].text.includes('(7)'));
  assert.equal(isNewWarning(warning, warning), false);
  assert.deepEqual(resolveWarning({ ...context, schoolingPays: false }).reasons.map(({ key }) => key), ['engineers']);
});

test('obecanje istrazivanja se racuna odvojeno od diplomaca (REQ-SW-1527)', () => {
  const steps = buildOffer([{ cost: 100, value: 10, gain: 2 }, { cost: 100, value: 10, gain: 0, research: 12 }]);
  assert.equal(promiseOf(steps, 200), 2);
  assert.equal(promiseOf(steps, 150, 'research'), 6);
});

test('kandidat iz razvojne kompanije nosi vrijednost tog mjesta (REQ-SW-1669)', () => {
  const [place] = createDevelopmentPlaces([{ id: 3, typeKey: 'design_bureau', level: 1, cityId: 1, stateId: 1, isOccupied: false }]);
  const board = { places: new Map([[place.key, place]]), levelSumsOf: () => ({}) };
  const engineer = { factoryId: null, workplaceType: 'development', workplaceId: 3, level: 5, profession: 'construction', skill: 'productivity' };
  assert.ok(resolveWorkplaceValue(engineer, board) > 500);
});
