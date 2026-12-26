import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { describePerkAtStrength, resolveGovernmentBonuses, resolvePerkLevelThreshold, resolvePerkStrength } from '../../../shared/government/index.js';

// REQ-SW-1482 (Issue #1113): pri imenovanju piše da neko u vladi već daje isti perk i koliki je.
await import('../helpers/frontendFakeDom.js');
document.oninput = null;
const { React, loadFrontendModule, mount } = await import('../helpers/frontendDomHarness.js');
const { rankCandidates } = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/utils/governmentUi.js', import.meta.url)));
const CandidatePicker = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/components/government/CandidatePicker.jsx', import.meta.url))).default;
const person = (id, fullName, perkKey, perkMinistry, perkLevel) => ({ id, fullName, perkKey, perkLabel: perkKey, perkMinistry, perkLevel, perkXp: resolvePerkLevelThreshold(perkLevel), level: 9, retirement: null });
const premier = person(1, 'Ana Premijer', 'logistician', 'defense', 8);
const minister = person(2, 'Ivo Ministar', 'industrialist', 'industry', 6);
const raw = ({ perkKey, perkXp, id }) => ({ id, perkKey, perkXp, level: 9 });
const recordFor = (candidates) => ({
  state: { id: 2 }, turnNumber: 9, candidates,
  posts: [{ post: 'premier', holder: premier, isPremier: true }, { post: 'industry', holder: minister }, { post: 'defense', label: 'Odbrana', holder: null }],
  rawPosts: [{ post: 'premier', appointedTurn: 1, engineer: raw(premier) }, { post: 'industry', appointedTurn: 1, engineer: raw(minister) }]
});
const noticeOf = (record, post, id) => rankCandidates(record, post).find(({ candidate }) => candidate.id === id).samePerk;

test('ministar sa perkom premijera vidi ko ga daje, koliki je i šta se mijenja', () => {
  const record = recordFor([person(3, 'Jaki', 'logistician', 'defense', 10), person(4, 'Slabi', 'logistician', 'defense', 1), person(5, 'Drugi', 'mobilizer', 'defense', 9)]);
  const personal = describePerkAtStrength('logistician', resolvePerkStrength(8) * 0.5);
  const strong = noticeOf(record, 'defense', 3);
  assert.ok(strong.includes(`Ana Premijer (Premijer, 8/10): ${personal}`), strong);
  assert.match(strong, /Važi samo jači, pa bi ukupno bilo/);
  assert.match(noticeOf(record, 'defense', 4), /ne povećava/);
  assert.equal(noticeOf(record, 'defense', 5), '');
});

test('isto važi za premijera sa perkom nekog ministra', () => {
  assert.match(noticeOf(recordFor([person(6, 'Novi', 'industrialist', 'industry', 10)]), 'premier', 6), /Ivo Ministar \(Industrija, 6\/10\)/);
});

test('ukupan bonus vlade je stvarno samo jači od dva ista perka', () => {
  const posts = [{ post: 'premier', appointedTurn: 1, engineer: raw(premier) }, { post: 'defense', appointedTurn: 1, engineer: raw(person(4, '', 'logistician', 'defense', 1)) }];
  const both = resolveGovernmentBonuses(posts, 9);
  assert.equal(both.strengths.logistician, Math.max(both.details.premier.strength, both.details.defense.strength));
});

test('upozorenje stoji uz kandidata u spisku', async (t) => {
  const record = recordFor([person(3, 'Jaki', 'logistician', 'defense', 10)]);
  const view = await mount(React.createElement(CandidatePicker, { record, post: record.posts[2], busy: false, onPick() {}, onBack() {} }));
  t.after(() => view.unmount());
  assert.match(view.container.querySelector('.gov-same-perk').textContent, /već daje Ana Premijer/);
});
