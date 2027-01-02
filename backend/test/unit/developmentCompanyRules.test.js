import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DEVELOPMENT_COMPANY_TYPES, isDevelopmentCompanyTypeUnlocked, pickDefaultDevelopmentCompanyName,
  resolveDevelopmentCompanyBuildCost, resolveDevelopmentCompanyIncome, resolveDevelopmentCompanyProgress,
  resolveDevelopmentEngineerIncome, resolveFactoryEngineerSeats
} from '../../../shared/economy/index.js';
import { createDevelopmentPlaces } from '../../../shared/education/workplace/developmentWorkplace.js';
import { resolveWorkplaceType } from '../../../shared/education/workplace/workplaceTypes.js';

const income = (companyLevel, engineerLevel, profession = 'construction') => Math.round(
  resolveDevelopmentEngineerIncome({ typeKey: 'design_bureau', companyLevel, engineerLevel, profession })
);

test('prihod inženjera prati tabelu iz analize', () => {
  assert.equal(income(1, 3), 570);
  assert.equal(income(1, 10), 1406);
  assert.equal(income(3, 6), 1261);
  assert.equal(income(8, 10), 2364);
  assert.equal(income(1, 3, 'industry'), Math.round(570 * 0.6) - 0);
});

test('prazna kompanija ne donosi ništa, a računarstvo množi prihod', () => {
  const company = { typeKey: 'engineering_bureau', level: 1, engineers: [] };
  assert.equal(resolveDevelopmentCompanyIncome(company), 0);
  const staffed = { ...company, engineers: [{ level: 1, profession: 'industry' }] };
  assert.equal(resolveDevelopmentCompanyIncome(staffed), 250);
  assert.equal(resolveDevelopmentCompanyIncome(staffed, 1.06), 265);
});

test('cijena, mjesta i katalog', () => {
  assert.equal(resolveDevelopmentCompanyBuildCost('design_bureau', 0), 100000);
  assert.equal(resolveDevelopmentCompanyBuildCost('design_bureau', 2), 200000);
  assert.equal(resolveDevelopmentCompanyProgress(0).seats, 5);
  assert.equal(resolveDevelopmentCompanyProgress(300).seats, 15);
  assert.deepEqual(DEVELOPMENT_COMPANY_TYPES.filter((type) => isDevelopmentCompanyTypeUnlocked(type, {})).map((type) => type.key),
    ['design_bureau', 'engineering_bureau']);
  assert.equal(isDevelopmentCompanyTypeUnlocked({ unlock: { branch: 'energetika', level: 2 } }, { energetika: 1 }), false);
  const first = pickDefaultDevelopmentCompanyName('design_bureau', 0, []);
  assert.notEqual(pickDefaultDevelopmentCompanyName('design_bureau', 0, [first]), first);
});

test('limit fabrike: 1 + nivo, uz prelaz od 8 poteza bez novih preko limita', () => {
  const over = { level: 2, occupied: 7, startTurn: 10 };
  assert.equal(resolveFactoryEngineerSeats({ ...over, turnNumber: 17 }), 7);
  assert.equal(resolveFactoryEngineerSeats({ ...over, turnNumber: 18 }), 3);
  assert.equal(resolveFactoryEngineerSeats({ level: 5, occupied: 0, startTurn: 10, turnNumber: 10 }), 6);
});

test('razvojna kompanija je vrsta radnog mjesta: 5 mjesta po nivou, struka vrste, zarada jednaka prihodu', () => {
  const [place] = createDevelopmentPlaces([{ id: 3, name: 'K', typeKey: 'design_bureau', cityId: 1, stateId: 2, level: 3 }]);
  assert.equal(place.key, 'development:3');
  assert.equal(place.capacity, 15);
  assert.equal(place.profession, 'construction');
  const engineer = { level: 6, profession: 'construction' };
  assert.equal(Math.round(resolveWorkplaceType('development').estimateEarnings({ place, engineer })), 1261);
});
