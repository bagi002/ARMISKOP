import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';

// Vlada "Moje drzave" (REQ-SW-624): kartice kabineta, pokazatelji, kartice odluka, vremenska linija resora i poredjenje kandidata.
const ui = loadFrontendModule(fileURLToPath(new URL('../../../frontend/src/utils/governmentCabinetUi.js', import.meta.url)));

const HOLDER = { id: 7, firstName: 'Ana', lastName: 'Petrovic', fullName: 'Ana Petrovic', perkLabel: 'Logisticar', perkLevel: 6 };
const RECORD = {
  turnNumber: 4,
  coordination: 1.2,
  posts: [
    { post: 'premier', label: 'Premijer', isPremier: true, holder: null, contribution: null, coordination: null },
    { post: 'defense', label: 'Ministarstvo odbrane', isPremier: false, holder: HOLDER, contribution: { strength: 0.5, matching: true, effectText: 'Održavanje vojske -8%' } },
    { post: 'finance', label: 'Ministarstvo finansija', isPremier: false, holder: null, contribution: null }
  ],
  managed: { premier: false, defense: true, finance: true },
  pendingDecisions: [{ id: 3 }]
};

test('kabinet: premijer odvojeno, inicijali, kompetencija kao traka, prazno mjesto i oznaka AI/igrac samo na zahtjev', () => {
  const plain = ui.buildCabinet(RECORD);
  assert.equal(plain.premier.key, 'premier');
  assert.equal(plain.premier.vacant, true);
  assert.equal(plain.premier.name, 'Bez premijera');
  assert.deepEqual(plain.ministers.map((seat) => seat.key), ['defense', 'finance']);
  const [defense, finance] = plain.ministers;
  assert.equal(defense.initials, 'AP');
  assert.deepEqual(defense.competence, { percent: 60, text: '6/10' });
  assert.equal(defense.style, 'Perk Logisticar');
  assert.equal(defense.effect, 'Održavanje vojske -8%');
  assert.equal(defense.control, null, 'bez GM nema oznake AI/igrac');
  assert.equal(finance.vacant, true);
  assert.equal(finance.competence, null);
  assert.equal(finance.style, 'vodi v.d. po mandatu');

  const gm = ui.buildCabinet(RECORD, { showControl: true });
  assert.equal(gm.ministers[0].control.label, 'AI vodi');
  assert.equal(gm.premier.control.label, 'Igrač');
});

test('pokazatelji kabineta: popunjenost, koordinacija, odluke i resori pod mandatom', () => {
  const kpis = Object.fromEntries(ui.buildCabinetKpis(RECORD).map((kpi) => [kpi.key, kpi]));
  assert.equal(kpis.filled.value, '1/3');
  assert.equal(kpis.coordination.value, '+20%');
  assert.equal(kpis.pending.value, '1');
  assert.equal(kpis.pending.tone, 'red');
  assert.equal(kpis.managed.value, '2/3');
});

test('kartica odluke: predlagač sa imenom nosioca, posljedica po vrsti i rok', () => {
  const card = ui.describePendingDecision({ id: 1, post: 'defense', kind: 'unknown', summary: 'Kupi 10 tenkova', expiresTurn: 5 }, RECORD);
  assert.equal(card.title, 'Kupi 10 tenkova');
  assert.equal(card.proposer, 'Ministarstvo odbrane · Ana Petrovic');
  assert.match(card.consequence, /izvršava pri obračunu/);
  assert.deepEqual(card.deadline, { text: 'Rok: još 1 potez (potez 5)', urgent: false });
  const urgent = ui.describePendingDecision({ id: 2, post: 'finance', kind: 'confederation_rights_demand', summary: '', expiresTurn: 4 }, RECORD);
  assert.equal(urgent.proposer, 'Ministarstvo finansija · v.d.');
  assert.equal(urgent.deadline.urgent, true);
  assert.match(urgent.consequence, /kontrom/);
});

test('vremenska linija resora: izmjene smjernica i riješene odluke samo te funkcije, najnovije prvo', () => {
  const timeline = ui.buildMinistryTimeline({
    post: 'defense',
    changes: [{ id: 1, turnNumber: 2, optionKey: null, actor: 'gm', changes: [] }],
    decisions: [
      { id: 9, post: 'defense', status: 'confirmed', summary: 'Nabavka', createdTurn: 3, resolvedTurn: 3, resultNote: 'Kupljeno.' },
      { id: 10, post: 'finance', status: 'rejected', summary: 'Kredit', createdTurn: 4, resolvedTurn: 4 }
    ]
  });
  assert.deepEqual(timeline.map((entry) => entry.key), ['d9', 'c1']);
  assert.equal(timeline[0].tag, 'Potvrđena');
  assert.equal(timeline[0].tone, 'green');
  assert.equal(timeline[0].text, 'Kupljeno.');
  assert.equal(timeline[1].tag, 'Smjernica');
});

test('poređenje kandidata: snaga u procentima, traka prema najboljem i razlika prema sadasnjem nosiocu', () => {
  const ranked = [
    { candidate: { id: 1, perkLevel: 8 }, strength: 0.8, matching: true },
    { candidate: { id: 2, perkLevel: 3 }, strength: 0.4, matching: false }
  ];
  const rows = ui.buildCandidateRows(ranked, RECORD.posts[1]);
  assert.deepEqual(rows.map((row) => [row.strengthPercent, row.barPercent, row.deltaText, row.isBest]), [
    [80, 100, '+30% od sadašnjeg', true],
    [40, 50, '−10% od sadašnjeg', false]
  ]);
  assert.equal(ui.buildCandidateRows(ranked, RECORD.posts[2])[0].deltaText, 'popunjava prazno mjesto');
});

test('nacrt rekonstrukcije označava izabrana mjesta bez diranja ostalih (REQ-SW-917)', () => {
  const cabinet = ui.buildCabinet(RECORD, { showControl: false });
  const target = cabinet.ministers.find((seat) => !seat.vacant);
  const other = cabinet.ministers.find((seat) => !seat.vacant && seat.key !== target.key);
  const draft = { [target.key]: { id: 99, firstName: 'Mila', lastName: 'Kos', fullName: 'Mila Kos' } };
  const result = ui.applyReshuffleDraft(cabinet, draft);
  const changed = result.ministers.find((seat) => seat.key === target.key);
  assert.equal(changed.name, 'Mila Kos');
  assert.equal(changed.initials, 'MK');
  assert.equal(changed.control.label, 'Nacrt');
  if (other) assert.equal(result.ministers.find((seat) => seat.key === other.key).name, other.name);
  assert.equal(ui.applyReshuffleDraft(cabinet, {}).ministers[0].name, cabinet.ministers[0].name);
});
