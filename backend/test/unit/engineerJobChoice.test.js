import assert from 'node:assert/strict';
import test from 'node:test';

const education = await import('../../../shared/education/index.js');
const economy = await import('../../../shared/economy/index.js');
const { factoryPlaces } = await import('../helpers/marketPlaces.js');

// Izbor posla inženjera (REQ-SW-1593, REQ-SW-1594, REQ-SW-1595).
const engineer = (id, extra = {}) => ({
  id, level: 5, skill: 'productivity', preference: 'science', graduatedTurn: 1, workStateId: 1, homeStateId: 1,
  factoryId: null, joinedFactoryTurn: null, ...extra
});
const factory = (id, level, extra = {}) => ({ id, stateId: 1, level, isOccupied: false, ...extra });
const boardOf = (places, engineers = []) => education.createJobBoard(places, engineers);
const run = (engineers, places, extra = {}) => education.runJobMarketRound({ engineers, places, turnNumber: 10, random: () => 0, ...extra });

// Radno mjesto sa ograničenim brojem mjesta i strukom; vrsta 'factory' daje procjenu zarade.
const limited = (id, level, capacity) => ({ ...factoryPlaces([factory(id, level)])[0], capacity });

test('zarada je razlika prihoda države po istim formulama kao obračun grada', () => {
  const places = factoryPlaces([factory(1, 5)]);
  const joiner = engineer(1);
  const { earnings } = education.resolveAttraction(boardOf(places), joiner, places[0]);
  const gross = (factories) => {
    const income = economy.resolveCityIncome(1000000, factories);
    return income.taxIncome + income.factoryIncome;
  };
  const productivity = education.resolveSkillEffect('productivity', 5);
  const expected = gross([{ level: 5, engineerEffects: { productivity } }]) - gross([{ level: 5 }]);
  assert.ok(Math.abs(earnings - expected) < 1e-6, `${earnings} != ${expected}`);
});

test('zarada: vrijedi manje uz kolege iste vještine, a više u jačoj fabrici', () => {
  const places = factoryPlaces([factory(1, 2), factory(2, 8)]);
  const joiner = engineer(9);
  const empty = boardOf(places);
  const crowded = boardOf(places, [engineer(1, { factoryId: 2, level: 20 })]);
  const inStrong = education.resolveAttraction(empty, joiner, places[1]);
  assert.ok(inStrong.earnings > education.resolveAttraction(empty, joiner, places[0]).earnings);
  assert.ok(education.resolveAttraction(crowded, joiner, places[1]).earnings < inStrong.earnings);
});

test('razvoj i održavanje vrijede koliko uštede na čuvanju nivoa; racionalizacija kad fale radnici', () => {
  const xp = economy.resolveFactoryLevelThreshold(5);
  const full = factoryPlaces([factory(1, 5, { xp })]);
  const short = factoryPlaces([factory(1, 5, { xp })], { population: 3000 });
  const earnings = (skill, places) => education.resolveAttraction(boardOf(places), engineer(1, { skill }), places[0]).earnings;
  assert.ok(earnings('development', full) > 0);
  assert.ok(earnings('maintenance', full) > 0);
  assert.ok(earnings('rationalization', short) > 0);
  assert.ok(earnings('rationalization', full) <= 0);
});

test('privlačnost: 3% po nivou za napredovanje i 20% za sklonost ka praksi', () => {
  const places = factoryPlaces([factory(1, 5)]);
  const plain = education.resolveAttraction(boardOf(places), engineer(1), places[0]);
  const practical = education.resolveAttraction(boardOf(places), engineer(2, { preference: 'practice' }), places[0]);
  assert.ok(Math.abs(plain.score - plain.earnings * 1.15) < 1e-6);
  assert.ok(Math.abs(practical.score - plain.score * 1.2) < 1e-6);
  assert.equal(practical.preferenceMatched, true);
});

test('zaposlen ostaje 4 poteza, a mijenja samo za bar 30% bolje uz šansu', () => {
  const places = factoryPlaces([factory(1, 2), factory(2, 8)]);
  const worker = (joinedFactoryTurn) => engineer(1, { factoryId: 1, joinedFactoryTurn });
  assert.equal(run([worker(7)], places).changes.length, 0);
  assert.equal(run([worker(6)], places).changes.length, 1);
  assert.equal(run([worker(6)], places, { random: () => 0.31 }).changes.length, 0);
  const equal = factoryPlaces([factory(1, 5), factory(2, 5)]);
  assert.equal(run([worker(1)], equal).changes.length, 0);
});

test('popunjeno mjesto se ne nudi, a prvi bira viši nivo', () => {
  const places = [limited(1, 8, 1), limited(2, 2, 2)];
  const { changes, engineers } = run([engineer(1, { level: 2 }), engineer(2, { level: 9 })], places);
  assert.deepEqual(changes.map((change) => [change.engineerId, change.toKey]), [[2, 'factory:1'], [1, 'factory:2']]);
  assert.equal(engineers.find((entry) => entry.id === 2).factoryId, 1);
});

test('kad mjesto izgubi nivo, višak po najnižem nivou traži novi posao', () => {
  const places = [limited(1, 5, 2), limited(2, 2, 1)];
  const staff = [4, 9, 2, 6].map((level, index) => engineer(index + 1, { level, factoryId: 1, joinedFactoryTurn: 9 }));
  assert.deepEqual(education.resolveExcessEngineers(places, staff).map((entry) => entry.level), [4, 2]);
  const result = run(staff, places);
  assert.deepEqual(result.excess.map((entry) => entry.engineerId).sort(), [1, 3]);
  assert.deepEqual(result.changes.map((change) => [change.engineerId, change.toKey]), [[1, 'factory:2']]);
  assert.equal(result.engineers.find((entry) => entry.id === 3).factoryId, null);
});

test('struka i sklonost: dopuna je ravnomjerna i uvijek ista, van struke 60%', () => {
  const traits = Array.from({ length: 180 }, (_, index) => education.traitsByOrdinal(index));
  const pairs = new Map();
  traits.forEach(({ profession, preference }) => pairs.set(`${profession}/${preference}`, (pairs.get(`${profession}/${preference}`) ?? 0) + 1));
  assert.equal(pairs.size, 18);
  assert.ok([...pairs.values()].every((count) => count === 10));
  assert.deepEqual(education.traitsByOrdinal(7), education.traitsByOrdinal(7));
  assert.equal(education.resolveProfessionFactor(null, 'energy'), 1);
  assert.equal(education.resolveProfessionFactor('energy', 'energy'), 1);
  assert.equal(education.resolveProfessionFactor('medicine', 'energy'), 0.6);
});

test('usmjerenje na struke: prazno je ravnomjerno, izbor prati udjele', () => {
  const even = education.resolveProfessionShares(null);
  assert.ok(Object.values(even).every((share) => Math.abs(share - 1 / 6) < 1e-9));
  assert.equal(education.rollProfessionByWeights({ medicine: 10 }, () => 0.99), 'medicine');
  assert.equal(education.rollProfessionByWeights(null, () => 0), 'industry');
});

test('isti ulaz daje isti ishod, bez obzira na redoslijed spiska', () => {
  const places = factoryPlaces([factory(1, 3), factory(2, 6), factory(3, 6)]);
  const staff = Array.from({ length: 30 }, (_, index) => engineer(index + 1, {
    level: 1 + (index % 7), skill: ['productivity', 'development', 'maintenance'][index % 3]
  }));
  const outcome = (list) => run(list, places).changes.map((change) => `${change.engineerId}>${change.toKey}`);
  assert.deepEqual(outcome(staff), outcome([...staff].reverse()));
});

test('razlog posla kaže zašto je tu i zašto je promijenio posao', () => {
  const offer = { place: { level: 6 }, earnings: 1234.4, preferenceMatched: true };
  const note = education.buildJobNote({ code: 'switched', turn: 12, offer, gain: 1.42, fromName: 'Stari pogon' });
  const text = education.describeJobNote(note, { preference: 'practice' });
  assert.match(text, /U potezu 12 je sam prešao ovamo iz: Stari pogon jer mu to mjesto vrijedi 42% više/);
  assert.match(text, /nivo 6 daje \+18% za napredovanje, sklonost \(praksa\) još \+20%/);
  const again = education.buildJobNote({ code: 'hired', turn: 15, offer, previous: education.buildJobNote({ code: 'excess', turn: 14, fromName: 'Pogon' }) });
  assert.match(education.describeJobNote(again), /U potezu 14 mjesto je izgubilo nivo.*U potezu 15 je sam izabrao/);
  assert.match(education.describeJobNote(null), /radi od ranije/);
});
