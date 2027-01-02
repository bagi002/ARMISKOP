import assert from 'node:assert/strict';
import test from 'node:test';
import {
  OPEN_TECHNOLOGY_BRANCHES, chooseBranches, resolveBranchBases, resolveBranchLevelValue
} from '../../../shared/science/index.js';
import { describeBranchEffect } from '../../../frontend/src/utils/scienceUi.js';

const city = { population: 100000, factories: [{ level: 4, xp: 600, engineerEffects: {} }] };

test('svih šest grana je otvoreno', () => {
  assert.equal(OPEN_TECHNOLOGY_BRANCHES.length, 6);
});

test('osnovice se računaju iz stanja vlasnika', () => {
  const bases = resolveBranchBases({ cities: [city], centers: [{ xp: 100 }], constructionPerTurn: 500, armyPerTurn: 900 });
  assert.ok(bases.industry > 0 && bases.medicine > 0);
  assert.equal(bases.computing, 0);
  assert.equal(bases.construction, 500);
  assert.equal(bases.military, 900);
  assert.equal(bases.energy, 0.015 * (600 * 300 + 100 * 400));
});

test('grane koje štede sa svakim nivoom vrijede manje, a industrija isto', () => {
  const bases = { industry: 1000, military: 1000 };
  assert.equal(resolveBranchLevelValue('industry', bases, 5), resolveBranchLevelValue('industry', bases, 0));
  assert.ok(resolveBranchLevelValue('military', bases, 5) < resolveBranchLevelValue('military', bases, 0));
});

// Premijer bira po vrijednosti: država sa velikom vojskom a malo fabrika ide u vojnu tehniku.
test('premijer bira granu prema položaju države', () => {
  const centers = [{ id: 1, branch: 'industry', research: 20 }];
  const pick = (bases) => chooseBranches({ centers, population: 600000, bases }).get(1);
  assert.equal(pick({ military: 100000, industry: 1000 }), 'military');
  assert.equal(pick({ industry: 100000, military: 1000 }), 'industry');
});

test('ekran kaže sniženje i ko procjenjuje vrijednost', () => {
  const text = describeBranchEffect({
    saves: true, percent: 17, percentPerLevel: 3, levelValue: 1200, affects: 'smrtnost', proposedBy: 'ministar unutrašnjih poslova'
  });
  assert.match(text, /^−17 % na smrtnost/);
  assert.match(text, /procjenjuje ministar unutrašnjih poslova/);
});
