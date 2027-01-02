import assert from 'node:assert/strict';
import test from 'node:test';
import { createRandom } from '../../../shared/map/prng.js';
import * as education from '../../../shared/education/index.js';
import { resolveDevelopmentCompanyIncome } from '../../../shared/economy/developmentCompanyPolicy.js';
import { createDevelopmentPlaces } from '../../../shared/education/workplace/developmentWorkplace.js';
import { createSciencePlace } from '../../../shared/education/workplace/scienceWorkplace.js';
import { createFactoryPlaces } from '../../../shared/education/workplace/factoryWorkplace.js';
import { applyEngineerPerkChoices } from '../../src/services/educationTurn/turnEngineerPerks.js';

const engineer = (id, level, extra = {}) => ({
  id, level, skill: 'productivity', profession: 'industry', preference: 'practice', graduatedTurn: 1,
  factoryId: null, workplaceType: null, workplaceId: null, workPerks: [], career: [], ...extra
});
const perks = (...keys) => keys.map((key) => ({ key, level: 5, turn: 1 }));
const company = { id: 7, name: 'Biro', typeKey: 'design_bureau', cityId: 1, stateId: 1, level: 2 };
const center = { id: 7, name: 'Centar', cityId: 1, stateId: 1, level: 3, places: 9, branch: 'industry', isOccupied: false };

test('REQ-SW-1660: Konstruktor i Vođa tima mijenjaju prihod kompanije', () => {
  const plain = [engineer(1, 6), engineer(2, 6), engineer(3, 6)];
  const { typeKey } = company;
  const income = (engineers) => resolveDevelopmentCompanyIncome({ typeKey, level: 2, engineers });
  const base = income(plain);
  assert.ok(base > 0);
  assert.ok(Math.abs(income([engineer(1, 6, { workPerks: perks('teamLead') }), plain[1], plain[2]]) - base * 1.05) < 1e-6);
  assert.ok(Math.abs(income([engineer(1, 6, { workPerks: perks('designer') }), plain[1], plain[2]]) - base * (1 + 0.1 / 3)) < 1e-6);
});

test('REQ-SW-1662: perkovi ulaze u procjenu mjesta pri izboru posla', () => {
  const [bureau] = createDevelopmentPlaces([company]);
  const lab = createSciencePlace(center, { points: 0, population: 1000000, bestLevel: 0, bases: { industry: 100000, computing: 0 } });
  const [factory] = createFactoryPlaces([{ id: 7, name: 'F', cityId: 1, stateId: 1, level: 3, xp: 700 }],
    new Map([[1, { population: 100000 }]]));
  const attraction = (place, keys) => {
    const subject = engineer(1, 8, { workPerks: perks(...keys) });
    return education.resolveAttraction(education.createJobBoard([place], [subject]), subject, place);
  };
  for (const [place, key] of [[bureau, 'designer'], [bureau, 'teamLead'], [lab, 'researcher'], [factory, 'plantMaster']]) {
    assert.ok(attraction(place, [key]).earnings > attraction(place, []).earnings, key);
  }
  for (const [place, key] of [[factory, 'foreman'], [lab, 'mentor']]) {
    assert.ok(attraction(place, [key]).score > attraction(place, []).score, key);
    assert.equal(attraction(place, [key]).earnings, attraction(place, []).earnings);
  }
  assert.equal(attraction(factory, ['researcher']).score, attraction(factory, []).score);
});

test('REQ-SW-1659: u centru i kompaniji inženjer bira perk tog mjesta', () => {
  const [bureau] = createDevelopmentPlaces([company]);
  const lab = createSciencePlace(center, {});
  const inCompany = [1, 2, 3].map((id) => engineer(id, 9, { workplaceType: 'development', workplaceId: 7 }));
  const inCenter = [4, 5].map((id) => engineer(id, 5, { workplaceType: 'science', workplaceId: 7 }));
  applyEngineerPerkChoices({ engineers: [...inCompany, ...inCenter], places: [bureau, lab], turnNumber: 5, random: createRandom('perk') });
  for (const entry of inCompany) assert.deepEqual(entry.workPerks.map((perk) => perk.key).sort(), ['designer', 'teamLead']);
  for (const entry of inCenter) assert.ok(['researcher', 'mentor'].includes(entry.workPerks[0].key));
  assert.ok(inCenter.filter((entry) => entry.workPerks[0].key === 'mentor').length <= 1);
});
