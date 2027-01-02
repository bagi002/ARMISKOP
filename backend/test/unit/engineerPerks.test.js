import assert from 'node:assert/strict';
import test from 'node:test';
import { createRandom } from '../../../shared/map/prng.js';
import * as education from '../../../shared/education/index.js';

const engineer = (id, level, extra = {}) => ({ id, level, skill: 'productivity', graduatedTurn: 1, workPerks: [], ...extra });
const withPerk = (id, level, key) => engineer(id, level, { workPerks: [{ key, level: 5, turn: 2 }] });

test('REQ-SW-1650: katalog ima četiri vještine sa diplome i šest perkova po parovima', () => {
  assert.equal(education.ENGINEER_PERKS.length, 10);
  assert.deepEqual(education.DIPLOMA_PERKS.map((perk) => perk.key), education.ENGINEER_SKILL_KEYS);
  for (const place of Object.values(education.PERK_PLACES)) assert.equal(education.choicePerksForPlace(place).length, 2);
  assert.deepEqual(education.PERK_CHOICE_LEVELS, [5, 8]);
});

test('REQ-SW-1651: izbor po nivou, po koristi, bez ponavljanja i isti za isto sjeme', () => {
  assert.equal(education.resolveDuePerkChoices(engineer(1, 4)), 0);
  assert.equal(education.resolveDuePerkChoices(engineer(1, 5)), 1);
  assert.equal(education.resolveDuePerkChoices(engineer(1, 9)), 2);
  assert.equal(education.resolveDuePerkChoices(withPerk(1, 7, 'foreman')), 0);
  const pick = (subject, benefits) => education.chooseEngineerPerk({
    engineer: subject, place: 'factory', benefits, random: createRandom('isto')
  });
  assert.equal(pick(engineer(1, 5), { plantMaster: 10, foreman: 1 }), 'plantMaster');
  assert.equal(pick(engineer(1, 5), { plantMaster: 1, foreman: 10 }), 'foreman');
  assert.equal(pick(withPerk(1, 8, 'foreman'), { plantMaster: 0, foreman: 10 }), 'plantMaster');
  const many = Array.from({ length: 200 }, (_, id) => pick(engineer(id + 1, 5), { plantMaster: 1, foreman: 1 }));
  const masters = many.filter((key) => key === 'plantMaster').length;
  assert.ok(masters > 40 && masters < 160, `sklonost i slučajnost dijele jednake: ${masters}`);
  assert.deepEqual(many, Array.from({ length: 200 }, (_, id) => pick(engineer(id + 1, 5), { plantMaster: 1, foreman: 1 })));
});

test('REQ-SW-1652: majstor pogona uvećava svoju vještinu za četvrtinu', () => {
  const plain = education.resolveFactoryEngineerEffects([engineer(1, 8), engineer(2, 4)]);
  const master = education.resolveFactoryEngineerEffects([withPerk(1, 8, 'plantMaster'), engineer(2, 4)]);
  assert.equal(master.levelSums.productivity, plain.levelSums.productivity + 2);
  assert.ok(master.productivity > plain.productivity);
});

test('REQ-SW-1653: poslovođa daje drugima 20 % iskustva, sebi ne, i ne sabira se', () => {
  const lead = withPerk(1, 6, 'foreman');
  const other = engineer(2, 3);
  assert.equal(education.resolveForemanXpFactor(other, [lead, other]), 1.2);
  assert.equal(education.resolveForemanXpFactor(lead, [lead, other]), 1);
  assert.equal(education.resolveForemanXpFactor(other, [lead, withPerk(3, 6, 'foreman'), other]), 1.2);
  const benefits = (colleagues) => education.resolveFactoryPerkBenefits({
    engineer: engineer(9, 5), colleagues, factoryLevel: 5, remainingTurns: 30
  });
  assert.equal(benefits([]).foreman, 0);
  const crowd = Array.from({ length: 10 }, (_, index) => ({ id: index + 20, level: 4, remainingTurns: 30, workPerks: [] }));
  assert.ok(benefits(crowd).foreman > benefits(crowd).plantMaster);
  assert.ok(benefits([...crowd, { id: 40, level: 4, remainingTurns: 30, workPerks: [{ key: 'foreman' }] }]).foreman < 0.5);
});

test('REQ-SW-1654: istraživač i mentor', () => {
  assert.equal(education.resolveResearcherPoints(withPerk(1, 5, 'researcher'), 4), 5);
  assert.equal(education.resolveResearcherPoints(engineer(1, 5), 4), 4);
  assert.equal(education.resolveMentoredStartXp(100, [engineer(1, 5)]), 100);
  assert.ok(Math.abs(education.resolveMentoredStartXp(100, [withPerk(1, 5, 'mentor'), withPerk(2, 5, 'mentor')]) - 110) < 1e-9);
  const benefits = education.resolveCenterPerkBenefits({
    basePoints: 4, colleagues: [withPerk(2, 6, 'mentor')], expectedGraduates: 1, startLevel: 3, remainingTurns: 30
  });
  assert.deepEqual(benefits, { researcher: 1, mentor: 0 });
});

test('REQ-SW-1655: konstruktor i vođa tima', () => {
  const member = (id, revenue, ...keys) => ({ id, revenue, workPerks: keys.map((key) => ({ key })) });
  const revenue = education.resolveCompanyRevenue([member(1, 100, 'designer'), member(2, 400), member(3, 300), member(4, 200, 'teamLead')]);
  assert.ok(Math.abs(revenue.get(1) - 110) < 1e-9);
  assert.deepEqual([revenue.get(2), revenue.get(3), revenue.get(4)].map(Math.round), [420, 315, 210]);
  const alone = member(1, 100);
  const benefits = education.resolveCompanyPerkBenefits({ engineer: alone, members: [alone] });
  assert.ok(benefits.designer > benefits.teamLead);
});

test('REQ-SW-1658: dosije kaže šta radi, šta miruje i kada se bira', () => {
  const subject = withPerk(1, 8, 'foreman');
  const working = education.describeEngineerPerks(subject, 'employed', 10);
  assert.deepEqual(working.entries.map((entry) => [entry.key, entry.active]), [['productivity', true], ['foreman', true]]);
  assert.equal(working.nextChoice, 'Novi perk bira u sljedećem potezu.');
  const away = education.describeEngineerPerks(subject, 'government', 10);
  assert.ok(away.entries.every((entry) => !entry.active && entry.reason === 'miruje dok je u vladi'));
  assert.equal(away.nextChoice, 'Novi perk bira kada se vrati na posao.');
  assert.equal(education.describeEngineerPerks({ ...subject, perkReadyTurn: 15 }, 'employed', 10).nextChoice, 'Novi perk bira u potezu 15.');
  const elsewhere = education.describeEngineerPerks({ ...subject, workplaceType: 'science' }, 'employed', 10);
  assert.ok(elsewhere.entries.every((entry) => !entry.active && entry.reason === 'radi samo u fabrici'));
  assert.equal(education.describeEngineerPerks(engineer(2, 3), 'unemployed', 10).nextChoice, 'Sljedeći perk bira na nivou 5.');
});
