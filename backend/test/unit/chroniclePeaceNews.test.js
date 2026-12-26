import assert from 'node:assert/strict';
import test from 'node:test';
import { renderChronicleStory } from '../../src/chronicle/chronicleTemplates.js';
import { peaceSummary } from '../../src/chronicle/chroniclePeaceFormat.js';

// Vijesti o miru i ratu (REQ-SW-921, REQ-SW-922).
const base = { warId: 60, warName: 'Ustanak RS u BiH', agreementName: 'Mir RS - BiH', sideA: 'Republika Srpska', sideB: 'Republika Bosna i Hercegovina', endedWar: true, untilTurn: null, months: null, terms: [] };

function render(type, payload) {
  return renderChronicleStory({ key: `${type}:1`, type, category: 'politics', importance: 80, payload }, 257, 177);
}

test('mir zadrzi okupirano: nacelo, teritorija, gradovi, trajanje i gubici', () => {
  const story = render('peace', {
    ...base,
    principle: 'uti_possidetis',
    territory: [{ kind: 'annex', from: 'Republika Srpska', to: 'Republika Bosna i Hercegovina', km2: 31000, cities: ['Banja Luka', 'Pale'] }],
    obligations: [{ type: 'non_aggression', first: 'Republika Srpska', second: 'Republika Bosna i Hercegovina', months: 24 }],
    warTurns: 10,
    losses: { A: 120, B: 80 }
  });
  assert.match(story.body, /okupirano ostaje kod okupatora/);
  assert.match(story.body, /31\.000 km² mijenja vlasnika/);
  assert.ok(story.details.some((line) => /zadržava 31\.000 km² teritorije države Republika Bosna i Hercegovina; gradovi: Banja Luka i Pale/.test(line)));
  assert.ok(story.details.some((line) => /Nenapadanje.*24 mjeseca|Nenapadanje.*2 godine/.test(line)));
  assert.ok(story.details.some((line) => line === 'Rat je trajao 2 godine i 6 mjeseci'));
  assert.ok(story.details.some((line) => /Gubici u ratu: Republika Srpska 120, Republika Bosna i Hercegovina 80/.test(line)));
});

test('mir sa povratkom granica i danakom', () => {
  const story = render('peace', {
    ...base,
    principle: 'status_quo_ante',
    territory: [{ kind: 'return', from: 'SR Jugoslavija', to: 'Republika Slovenija', km2: 5200, cities: [] }],
    obligations: [{ type: 'income_tribute', first: 'A', second: 'B', percent: 10, months: 12 }]
  });
  assert.ok(story.details.some((line) => /predratne granice/.test(line)));
  assert.ok(story.details.some((line) => /vraća državi Republika Slovenija 5\.200 km²/.test(line)));
  assert.ok(story.details.some((line) => /Danak: A plaća državi B 10% prihoda u narednih 1 godina/.test(line)));
});

test('stari dogadjaj mira bez novih polja i dalje se prikazuje', () => {
  const story = render('peace', { ...base, terms: ['Republika A placa reparacije strani B: 100 EUR u 4 rata'] });
  assert.deepEqual(story.details, ['Republika A placa reparacije strani B: 100 EUR u 4 rata']);
  const bare = render('peace', base);
  assert.match(bare.title, /Mir potpisan|sklopili mir/);
  assert.deepEqual(bare.details, []);
});

test('kraj rata i pocetak rata prikazuju trajanje, gubitke i strane', () => {
  const end = render('war_end', { warId: 1, warName: 'R', sideA: 'A', sideB: 'B', reason: 'side_destroyed', warTurns: 8, losses: { A: 5, B: 9 }, participants: { A: ['A', 'C'], B: ['B'] } });
  assert.ok(end.details.includes('Rat je trajao 2 godine'));
  assert.ok(end.details.includes('Na strani A: A, C'));
  const start = render('war_start', { warId: 1, warName: 'R', sideA: 'A', sideB: 'B', participants: { A: ['A'], B: ['B'] } });
  assert.deepEqual(start.details, []); // istoimeni jedini ucesnik ne nosi novu informaciju
  const oldEnd = render('war_end', { warId: 1, warName: 'R', sideA: 'A', sideB: 'B', reason: 'territory_lost' });
  assert.deepEqual(oldEnd.details, []);
});

test('ustanak navodi oslobodjene gradove', () => {
  const story = render('uprising', { state: { id: 1, name: 'RS' }, target: { id: 2, name: 'BiH' }, cells: 14, cities: [{ id: 1, name: 'Bihac' }, { id: 2, name: 'Cazin' }], warName: 'Ustanak' });
  assert.ok(story.details.includes('Oslobođeni gradovi: Bihac i Cazin'));
  assert.ok(story.details.includes('Rat: Ustanak'));
  assert.deepEqual(render('uprising', { state: { id: 1, name: 'RS' }, target: { id: 2, name: 'BiH' }, cells: 0 }).details, []);
});

test('vracena teritorija ne menja vlasnika u sazetku mira (REQ-SW-921)', () => {
  const summary = peaceSummary({ territory: [{ kind: 'return', km2: 500 }, { kind: 'annex', km2: 200 }] });
  assert.match(summary, /200 km² mijenja vlasnika; 500 km² se vraća/);
});
