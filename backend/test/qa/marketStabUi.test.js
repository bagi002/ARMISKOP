import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MARKET_FORM_LIMITS, validateContractRequest, validateCounterValue, validateTenderForm, withoutError
} from '../../../frontend/src/utils/marketFormValidation.js';
import {
  buildNegotiationFilterTabs, buildTenderFilterTabs, contractArmyLink, countOfferedBids, describeTenderStatus,
  filterNegotiations, filterTenders, resolveSelectedTender
} from '../../../frontend/src/utils/tenderScreenUi.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const PROC = 'frontend/src/components/procurement';

// Issue #486: vojni market, tenderi i pregovori u varijanti Štab (REQ-SW-1050..1052).

test('pragovi formi su isti kao na serveru', () => {
  const procurement = read('backend/src/services/companies/procurementValidation.js');
  const tender = read('backend/src/services/companies/tenderValidation.js');
  assert.doesNotMatch(procurement, /MAX_QUANTITY/);
  assert.doesNotMatch(tender, /MAX_TENDER_QUANTITY/);
  assert.match(procurement, new RegExp(`'Traženi popust', ${MARKET_FORM_LIMITS.maxDiscountPercent / 100}\\)`));
});

test('zahtjev za ponudu: vojska, količina, avans i popust', () => {
  const ok = validateContractRequest({ quantity: '10', advancePercent: '', discountPercent: '5' }, { armyId: '3' });
  assert.deepEqual(ok, {});
  assert.deepEqual(validateContractRequest({ quantity: '5001', advancePercent: '', discountPercent: '' }, { armyId: '3' }), {});
  const bad = validateContractRequest({ quantity: '0', advancePercent: '120', discountPercent: '25' }, { armyId: '' });
  assert.deepEqual(Object.keys(bad).sort(), ['advancePercent', 'armyId', 'discountPercent', 'quantity']);
  assert.match(bad.quantity, /cijeli broj/);
  assert.match(validateContractRequest({ quantity: '1.5' }, { armyId: '1' }).quantity, /cijeli broj/);
  assert.match(validateContractRequest({ quantity: '' }, { armyId: '1' }).quantity, /Upiši količinu/);
  assert.match(validateContractRequest({ quantity: '1' }, {}, { hasArmies: false }).armyId, /nema vojsku/);
});

test('tender: rok i kriterijumi su opcioni, ali ispravni', () => {
  const base = { quantity: '10', deadlineInTurns: '', minAttack: '', minDefense: '', minHealth: '', minPoints: '' };
  assert.deepEqual(validateTenderForm(base, { armyId: '2' }), {});
  const bad = validateTenderForm({ ...base, quantity: '0', deadlineInTurns: '0', minAttack: '-1', minPoints: 'x' }, { armyId: '2' });
  assert.deepEqual(Object.keys(bad).sort(), ['deadlineInTurns', 'minAttack', 'minPoints', 'quantity']);
});

test('kontraponuda traži vrijednost u granicama izabranog uslova', () => {
  assert.match(validateCounterValue('quantity', ''), /Upiši novu vrijednost/);
  assert.equal(validateCounterValue('quantity', '200'), '');
  assert.match(validateCounterValue('advanceShare', '101'), /Avans/);
  assert.match(validateCounterValue('requestedDiscount', '21'), /popust/);
  assert.equal(validateCounterValue('scheduleKind', 'all_at_once'), '');
  assert.deepEqual(withoutError({ quantity: 'x', armyId: 'y' }, 'quantity'), { armyId: 'y' });
});

test('status tendera je tekst uz ton, filter U toku / Završeni ima broj', () => {
  assert.deepEqual(describeTenderStatus('open'), { label: 'Otvoren · izaberi ponudu', tone: 'green' });
  assert.equal(describeTenderStatus('cancelled').tone, 'red');
  assert.equal(describeTenderStatus('nepoznat').tone, 'neutral');
  const tenders = [
    { id: 1, status: 'awarded' }, { id: 2, status: 'open', bids: [{ status: 'offered' }, { status: 'declined' }] },
    { id: 3, status: 'development' }, { id: 4, status: 'expired' }
  ];
  assert.deepEqual(buildTenderFilterTabs(tenders).map((tab) => tab.badge), ['2', '2']);
  assert.deepEqual(filterTenders(tenders, 'active').map((tender) => tender.id), [2, 3]);
  assert.deepEqual(filterTenders(tenders, 'closed').map((tender) => tender.id), [1, 4]);
  assert.equal(countOfferedBids(tenders[1]), 1);
});

test('izbor tendera: traženi, pa prvi otvoren, pa prvi u listi', () => {
  const list = [{ id: 5, status: 'development' }, { id: 6, status: 'open' }];
  assert.equal(resolveSelectedTender(list, 5).id, 5);
  assert.equal(resolveSelectedTender(list, 99).id, 6);
  assert.equal(resolveSelectedTender([{ id: 7, status: 'expired' }], null).id, 7);
  assert.equal(resolveSelectedTender([], 1), null);
});

test('pregovori: filter Otvoreni / Zatvoreni i link ugovora na nabavke vojske', () => {
  const negotiations = [{ status: 'offered' }, { status: 'accepted' }, { status: 'cancelled' }];
  assert.deepEqual(buildNegotiationFilterTabs(negotiations).map((tab) => tab.badge), ['1', '2']);
  assert.equal(filterNegotiations(negotiations, 'closed').length, 2);
  assert.equal(contractArmyLink(4, 9), '/simulations/4/armies/9?view=procurement');
  assert.equal(contractArmyLink(4, null), null);
});

test('market: zaglavlje sa kupcem i jedan glavni panel vezan za tab', () => {
  const view = read('frontend/src/components/SimulationMarketView.jsx');
  assert.match(view, /<MarketCommandHead/);
  assert.match(view, /<GameTabPanels tabs=\{gameTabs\} groupId=\{TAB_GROUP\}[^>]*>\s*<GamePanel main/);
  assert.match(view, /groupId=\{TAB_GROUP\}/);
  assert.match(view, /onRetry=\{market\.reload\}/);
  assert.equal(existsSync(join(root, PROC, 'MarketBuyerBar.jsx')), false);
  assert.match(read('frontend/src/styles/global.css'), /@import '\.\/market-command\.css'/);
  assert.ok(existsSync(join(root, 'frontend/src/styles/market-command.css')));
});

test('ponuda, tender i pregovor dijele zaglavlje detalja', () => {
  for (const name of ['TenderCard', 'NegotiationPanel', 'ContractRequestForm']) {
    assert.match(read(`${PROC}/${name}.jsx`), /<ProcurementDetailHead/, name);
  }
  const tab = read(`${PROC}/MarketTendersTab.jsx`);
  assert.match(tab, /<TenderList/);
  assert.match(tab, /GameTabs asFilter/);
  assert.match(tab, /<ViewState[\s\S]*?onRetry=\{reload\}/);
  assert.match(read(`${PROC}/MarketNegotiationsTab.jsx`), /GameTabs asFilter/);
});

test('forme: FormField, busy dugme, greška servera i fokus na neispravno polje', () => {
  for (const name of ['TenderForm', 'ContractRequestForm', 'NegotiationCounterForm']) {
    const source = read(`${PROC}/${name}.jsx`);
    assert.match(source, /FormField|ContractTermsFields/, name);
    assert.match(source, /useInvalidFocus\(formRef, attempt\)/, name);
    assert.match(source, /noValidate/, name);
    assert.match(source, /busy=\{/, name);
  }
  assert.match(read(`${PROC}/TenderForm.jsx`), /<ErrorState compact/);
  assert.match(read(`${PROC}/ContractRequestForm.jsx`), /<ErrorState compact/);
});

test('otkaz tendera i odustajanje od pregovora traže potvrdu igre', () => {
  assert.match(read('frontend/src/hooks/useTenders.js'), /await confirm\(\{[\s\S]*?Otkaži tender/);
  assert.match(read(`${PROC}/NegotiationPanel.jsx`), /await confirm\(\{[\s\S]*?Odustani od pregovora/);
});
