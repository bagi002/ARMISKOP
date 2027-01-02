import assert from 'node:assert/strict';
import test from 'node:test';

const { factoryPlaces } = await import('../helpers/marketPlaces.js');
const education = await import('../../../shared/education/index.js');
const economy = await import('../../../shared/economy/index.js');

const sequence = (values) => {
  let index = 0;
  return () => values[index++ % values.length];
};

test('univerzitet: cena, nivo, odrzavanje, diplomci bez gornje granice', () => {
  assert.equal(education.resolveUniversityBuildCost(0), 150000);
  assert.equal(education.resolveUniversityBuildCost(2), 300000);
  assert.equal(education.resolveUniversityInvestmentCost(10), 4000);
  assert.equal(education.resolveUniversityUpkeep(1), 4000);
  assert.equal(education.resolveUniversityUpkeep(5), 10000);
  assert.equal(education.resolveUniversityLevel(1000), 5);
  assert.ok(Math.abs(education.resolveExpectedGraduates(5) - 0.2 * 5 ** 0.8) < 1e-9);
  assert.equal(education.rollGraduateCount(1, () => 0.1), 1);
  assert.equal(education.rollGraduateCount(1, () => 0.5), 0);
  assert.equal(education.rollGraduateCount(100, () => 0.99), Math.floor(0.2 * 100 ** 0.8));
  assert.ok(education.rollGraduateCount(100, () => 0.99) > 3);
  assert.equal(education.decayUniversityXp(1000), 985);
});

test('profil univerziteta odredjuje udeo vestina', () => {
  const general = education.resolveProfileSkillShares('general');
  assert.equal(Object.keys(general).length, 4);
  assert.ok(Object.values(general).every((share) => share === 0.25));
  const focused = education.resolveProfileSkillShares('productivity');
  assert.equal(focused.productivity, 0.5);
  assert.ok(Math.abs(Object.values(focused).reduce((sum, share) => sum + share, 0) - 1) < 1e-9);
  assert.equal(education.rollGraduateSkill('productivity', () => 0.49), 'productivity');
  assert.equal(education.normalizeUniversityProfile('mentorstvo'), 'general');
});

test('inzenjer: pocetni nivo bez granice, XP pragovi i napredovanje', () => {
  assert.equal(education.rollEngineerStartLevel(1, () => 0.99), 1);
  assert.equal(education.rollEngineerStartLevel(5, () => 0), 2);
  assert.equal(education.rollEngineerStartLevel(5, () => 0.99), 4);
  assert.equal(education.rollEngineerStartLevel(20, () => 0.99), 14);
  assert.deepEqual(
    [education.resolveEngineerStartLevelRange(10).min, education.resolveEngineerStartLevelRange(10).max],
    [4, 7]
  );
  assert.equal(education.resolveEngineerLevelThreshold(3), 120);
  assert.equal(education.resolveEngineerLevel(119), 2);
  assert.equal(education.resolveEngineerLevel(120), 3);
  assert.equal(education.resolveEngineerXpGain(5), 20);
  assert.equal(education.projectEngineerFinalLevel(education.resolveEngineerLevelThreshold(3), 40, 5), 7);
  assert.equal(education.isEngineerRetiring(10, 50), true);
  assert.equal(education.isEngineerRetiring(10, 49), false);
});

test('vestine: efekat raste bez granice broja inzenjera, ali sve sporije', () => {
  assert.ok(Math.abs(education.resolveSkillEffect('productivity', 13) - 0.6 * (1 - Math.exp(-13 / 30))) < 1e-9);
  const effects = education.resolveFactoryEngineerEffects([
    { skill: 'productivity', level: 6 },
    { skill: 'productivity', level: 4 },
    { skill: 'maintenance', level: 3 }
  ]);
  assert.equal(effects.levelSums.productivity, 10);
  assert.ok(effects.maintenance > 0.1 && effects.maintenance < 0.12);
  assert.equal(effects.rationalization, 0);
  const first = education.resolveMarginalSkillEffect('rationalization', 0, 5);
  const later = education.resolveMarginalSkillEffect('rationalization', 50, 5);
  assert.ok(later > 0 && later < first);
  assert.ok(education.resolveSkillEffect('rationalization', 100) < 0.4);
  assert.ok(education.resolveSkillEffect('rationalization', 100000) <= 0.4);
});

test('efekti na fabriku: manje radnika, veci profit, jeftinije ulaganje, sporiji pad XP-a', () => {
  const plain = economy.resolveCityIncome(1000000, [{ level: 5 }]);
  const engineered = economy.resolveCityIncome(1000000, [{ level: 5, engineerEffects: { rationalization: 0.2, productivity: 0.1 } }]);
  assert.equal(engineered.workersByFactory[0], Math.round(plain.workersByFactory[0] * 0.8));
  assert.ok(Math.abs(engineered.factoryIncome - plain.factoryIncome * 1.1) < 1e-6);
  assert.equal(economy.resolveFactoryInvestmentCost(10, 0.5), 1500);
  assert.equal(economy.resolveFactoryInvestmentCost(10), 3000);
  assert.ok(economy.decayFactoryXp(1000, 0.5) > economy.decayFactoryXp(1000));
});

test('trziste inzenjera: najbolji biraju prvi, okupirana fabrika se ne nudi', () => {
  const factories = [
    { id: 1, stateId: 1, level: 5, staffingPercent: 100, isOccupied: false },
    { id: 2, stateId: 1, level: 2, staffingPercent: 100, isOccupied: false },
    { id: 3, stateId: 1, level: 9, staffingPercent: 100, isOccupied: true }
  ];
  const engineer = (id, level, skill, extra = {}) => ({
    id, level, skill, graduatedTurn: 1, workStateId: 1, nationalityId: 101, factoryId: null, joinedFactoryTurn: null, ...extra
  });
  const engineers = [engineer(1, 2, 'productivity'), engineer(2, 6, 'productivity'), engineer(3, 4, 'productivity')];
  const { changes } = education.runJobMarketRound({ engineers, places: factoryPlaces(factories), turnNumber: 2, random: () => 0 });
  const placed = new Map(changes.map((change) => [change.engineerId, change.offer.place.id]));
  assert.equal(placed.get(2), 1);
  assert.deepEqual(changes.map((change) => change.engineerId), [2, 3, 1]);
  assert.ok(![...placed.values()].includes(3));
});

test('prelazak: tek posle 4 poteza, uz G >= 1.3 i sansu min(30%, 20% x (G - 1))', () => {
  assert.equal(education.resolveSwitchChance(1.29), 0);
  assert.ok(Math.abs(education.resolveSwitchChance(1.3) - 0.06) < 1e-9);
  assert.equal(education.resolveSwitchChance(4), 0.3);
  const factories = [
    { id: 1, stateId: 1, level: 1, staffingPercent: 0, isOccupied: false },
    { id: 2, stateId: 1, level: 8, staffingPercent: 100, isOccupied: false }
  ];
  const base = { level: 3, skill: 'development', graduatedTurn: 1, workStateId: 1, nationalityId: 101, factoryId: 1 };
  const fresh = education.runJobMarketRound({ engineers: [{ id: 1, ...base, joinedFactoryTurn: 8 }], places: factoryPlaces(factories), turnNumber: 10, random: () => 0 });
  assert.equal(fresh.changes.length, 0);
  const settled = education.runJobMarketRound({ engineers: [{ id: 1, ...base, joinedFactoryTurn: 2 }], places: factoryPlaces(factories), turnNumber: 10, random: () => 0 });
  assert.deepEqual(settled.changes.map(({ engineerId, fromKey, toKey, toStateId }) => ({ engineerId, fromKey, toKey, toStateId })),
    [{ engineerId: 1, fromKey: 'factory:1', toKey: 'factory:2', toStateId: 1 }]);
});

test('prinudni gubitak posla: zatvorena fabrika i promena vlasnika grada', () => {
  const placeByKey = new Map([['factory:1', { id: 1, stateId: 2 }]]);
  const result = education.resolveForcedJobLoss([
    { id: 1, factoryId: 1, workStateId: 1, nationalityId: 101 },
    { id: 2, factoryId: 1, workStateId: 1, nationalityId: 102 },
    { id: 3, factoryId: 9, workStateId: 1, nationalityId: 101 }
  ], placeByKey, undefined, (stateId) => 100 + stateId);
  assert.equal(result[0].lostJob, true);
  assert.equal(result[1].lostJob, false);
  assert.equal(result[1].workStateId, 2);
  assert.equal(result[2].factoryId, null);
});

test('seljenje: samo iz siromasne drzave u bogatiju sa bar duplo vecom privlacnoscu', () => {
  const factories = [
    { id: 1, stateId: 1, level: 1, staffingPercent: 0, isOccupied: false },
    { id: 2, stateId: 2, level: 6, staffingPercent: 100, isOccupied: false }
  ];
  const states = [{ id: 1, name: 'A', gdpPerCapita: 1 }, { id: 2, name: 'B', gdpPerCapita: 10 }];
  const engineer = { id: 1, level: 3, skill: 'productivity', graduatedTurn: 1, workStateId: 1, factoryId: 1, arrivedStateTurn: 1 };
  const moves = education.planEngineerMigration({ engineers: [engineer], places: factoryPlaces(factories), states, worldGdpPerCapita: 5, turnNumber: 6, random: () => 0.05 });
  assert.deepEqual(moves.map(({ offer, gain, ...move }) => move), [{ engineerId: 1, fromStateId: 1, toStateId: 2, fromKey: 'factory:1', toKey: 'factory:2' }]);
  assert.equal(education.planEngineerMigration({ engineers: [engineer], places: factoryPlaces(factories), states, worldGdpPerCapita: 5, turnNumber: 6, random: () => 0.2 }).length, 0);
  assert.equal(education.planEngineerMigration({ engineers: [engineer], places: factoryPlaces(factories), states, worldGdpPerCapita: 1.2, turnNumber: 6, random: () => 0 }).length, 0);
  assert.equal(education.planEngineerMigration({ engineers: [engineer], places: factoryPlaces(factories), states, worldGdpPerCapita: 5, turnNumber: 3, random: () => 0 }).length, 0);
  assert.equal(education.resolveWorldGdpPerCapita([{ turnIncome: 100, population: 10 }, { turnIncome: 300, population: 30 }]), 10);
});

test('imena inzenjera: baza od 40 imena i 40 prezimena', () => {
  assert.equal(education.ENGINEER_FIRST_NAMES.length, 40);
  assert.equal(education.ENGINEER_LAST_NAMES.length, 40);
  assert.deepEqual(education.pickEngineerName(sequence([0, 0.999])), { firstName: 'Marko', lastName: 'Zorić' });
});
