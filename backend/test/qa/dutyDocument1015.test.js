import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { createEconomySimulation, run, stateIdByName } from '../helpers/economyTestHarness.js';
import { React, loadFrontendModule } from '../helpers/frontendRenderHarness.js';
import { click, findButton, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1428 (Issue #1015): izabrana obaveza je službeni dokument sa potpisom nadležnog ministra.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${name}`, import.meta.url)));
const { buildDutyDocument } = load('utils/dutyDocumentUi.js');
const Dossier = load('components/state/economy/StateDutyDossier.jsx').default;
const { insertGovernmentPost } = await import('../../src/repositories/simulationGovernmentRepository.js');
const { getStateFinanceRecord } = await import('../../src/services/stateFinance/stateFinanceService.js');

const weapon = (name, category, quantity, upkeep) => ({ name, category, categoryLabel: category, quantity, upkeep, unitPrice: 100, upkeepPerUnit: upkeep / quantity, readiness: { active: quantity } });
const armyUpkeep = {
  summary: { perTurn: 100, active: { quantity: 60, upkeep: 90 }, reserve: { quantity: 20, upkeep: 10 }, formation: { quantity: 0, upkeep: 0 }, transit: { quantity: 0, upkeep: 0 } },
  weapons: [weapon('T-34', 'Tenkovi', 10, 50), weapon('Top', 'Artiljerija', 20, 20), weapon('Jak', 'Avioni', 5, 10), weapon('Puška', 'Puške', 45, 20)],
  categories: [{ category: 'tank', categoryLabel: 'Tenkovi', quantity: 10, upkeep: 50 }, { category: 'gun', categoryLabel: 'Puške', quantity: 45, upkeep: 20 }],
  armies: [{ armyId: 1, name: 'Prva', quantity: 60, upkeep: 90 }, { armyId: 2, name: 'Druga', quantity: 20, upkeep: 10 }]
};
const record = { state: { id: 3, name: 'Republika' }, simulation: { turnNumber: 9 }, armyUpkeep, ministers: { defense: 'Ana Anić' }, expenses: { last: { hasData: false } },
  ministerForecast: { items: [{ label: 'Ministarstvo industrije', amount: 33 }] },
  un: { isMember: true, taxPercent: 1, estimatedTax: 12, estimatedFine: 5, violationCount: 2, paid: { tax: 30, fine: 1, manual: 2, imfRepaid: 3 } } };
const timeline = { turn: 9, year: 1960, month: 3 };
const item = (id, kind, amount, fields = {}) => ({ id, source: 'item', kind, label: id, amount, group: 'now', item: { detail: 'osnov' }, ...fields });
const debt = { id: 7, kind: 'imf', status: 'active', remainingAmount: 900, installmentAmount: 90, paidInstallments: 2, installmentCount: 12, remainingInstallments: 10, principalAmount: 1000, interestPercent: 5, resolutionNumber: 4 };
const build = (duty, filter = 'all') => buildDutyDocument({ duty, filter, record, timeline });

test('svaka vrsta obaveze ima nadležno ministarstvo, broj, zbir i potpis', () => {
  const upkeep = build(item('army_upkeep', 'upkeep', 100));
  assert.deepEqual([upkeep.state, upkeep.ministry, upkeep.number, upkeep.date], ['Republika', 'Ministarstvo odbrane', 'OB 4/1960', 'Mart 1960, potez 9']);
  assert.deepEqual(upkeep.signature, { name: 'Ana Anić', role: 'ministar odbrane', isActing: false });
  assert.match(upkeep.text[1], /T-34 \(10 kom, 50 EUR\), Top \(20 kom, 20 EUR\) i Jak \(5 kom, 10 EUR\)\. To je 80% cijelog iznosa/);
  assert.deepEqual(upkeep.tables.map(({ title, rows }) => [title, rows.length]), [['Po kategorijama', 2], ['Po spremnosti', 2], ['Po vojsci', 2]]);
  const loan = build({ id: 'imf-7', source: 'debt', kind: 'debts', label: 'MMF', amount: 90, group: 'now', debt });
  assert.deepEqual([loan.ministry, loan.number, loan.total.value, loan.signature.name], ['Ministarstvo finansija', 'MMF 7/1960', '90 EUR', 'Vršilac dužnosti']);
  assert.ok(loan.facts.some(([label, value]) => label === 'Rezolucija UN' && value === 4));
  const rate = build({ id: 'ugovor-5-2', source: 'contract', kind: 'contracts', amount: 70, group: 'later', contract: { id: 5, companyName: 'Zastava', productName: 'Tenk', quantity: 4, totalValue: 210, paidTotal: 0 }, installment: { seq: 2, dueTurn: 12, amount: 70 } });
  assert.deepEqual([rate.number, rate.total.label], ['UG 5-2/1960', 'Iznos ove rate']);
  assert.deepEqual([build(item('un_tax', 'un', 12, { isEstimate: true })).total.value, build(item('university_upkeep', 'upkeep', 8)).ministry], ['≈ 12 EUR', 'Ministarstvo prosvjete']);
  assert.deepEqual([build(item('minister_investments', 'other', 33)).number, build(item('minister_investments', 'other', 33)).signature.role], ['VL 9/1960', 'predsjednik vlade']);
  assert.equal(build(undefined, 'un').total, null, 'izvještaj UN postoji i bez dospjele stavke');
});

test('radnje su ispod papira, a puna tabela naoružanja se otvara posebno', async (t) => {
  const props = { filter: 'all', record, simulationId: 4, stateId: 3, timeline, returnTo: '/', onChanged() {}, onOpenLedger() {} };
  const view = await mount(React.createElement(Dossier, { ...props, duty: item('army_upkeep', 'upkeep', 100) }), { path: '/' });
  t.after(() => view.unmount());
  const paper = view.container.querySelector('.paper');
  assert.equal(paper.querySelectorAll('button').length, 0, 'na papiru nema dugmadi');
  assert.ok(findButton(view.container.querySelector('.ks-dossier-foot'), 'Knjiga rashoda'));
  await click(findButton(view.container, 'Puna tabela naoružanja'));
  const dialog = document.body.querySelector('[role="dialog"]').textContent;
  for (const label of ['Spremnost', 'Cijena po komadu', 'Održavanje po komadu', 'Puška']) assert.ok(dialog.includes(label), label);
});

test('zapis finansija nosi imena nosilaca funkcija', async () => {
  const simulationId = await createEconomySimulation({ s0: ['Alfagrad'], s1: ['Gamagrad'] });
  const north = await stateIdByName(simulationId, 'Sever');
  assert.deepEqual((await getStateFinanceRecord(simulationId, north)).ministers, {});
  const { lastID, id } = await run(
    `INSERT INTO simulation_engineers (simulation_id, first_name, last_name, skill, nationality_state_id, home_state_id, work_state_id, graduated_turn, arrived_state_turn)
     VALUES (?, 'Ana', 'Anić', 5, ?, ?, ?, 1, 1);`, [simulationId, north, north, north]);
  await insertGovernmentPost({ simulationId, stateId: north, post: 'defense', engineerId: lastID ?? id, appointedTurn: 1 });
  assert.deepEqual((await getStateFinanceRecord(simulationId, north)).ministers, { defense: 'Ana Anić' });
});
