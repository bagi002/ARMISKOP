import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1222 (Issue #595): tekst za igrača na Toku novca, UN-u, gradovima i ugovorima je sa dijakriticima.
const source = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const load = (path) => loadFrontendModule(source(path));
const { buildEconomyKpis, resolveShortage } = load('utils/stateMoneyFlowUi.js');
const { UN_TIMELINE_FILTERS } = load('utils/unTimelineUi.js');
const { UN_COMPLIANCE_FILTERS, summarizeCompliance } = load('utils/unComplianceUi.js');
const OwnedLink = load('components/multiplayer/OwnedLink.jsx').default;

test('Tok novca: pokazatelji i manjak sa dijakriticima, ključevi isti', () => {
  const record = { state: { budget: 100 }, incomeForecast: { total: 50, items: [] }, obligations: { total: 400, items: [] }, debts: null };
  const kpis = buildEconomyKpis(record);
  assert.deepEqual(kpis.map((kpi) => kpi.key), ['inflow', 'outflow', 'balance', 'debt']);
  assert.deepEqual(kpis.map((kpi) => kpi.label), ['Stiže pri obračunu', 'Plaća se pri obračunu', 'Saldo obračuna', 'Naš dug']);
  assert.match(resolveShortage(record).text, /sljedećeg obračuna/);
});

test('UN filteri i tuđa država sa dijakriticima', () => {
  assert.equal(UN_TIMELINE_FILTERS.find((filter) => filter.key === 'membership').label, 'Članstvo');
  assert.deepEqual(UN_COMPLIANCE_FILTERS.map((filter) => filter.key), ['all', 'violations', 'restricted', 'compliant']);
  assert.deepEqual(UN_COMPLIANCE_FILTERS.map((filter) => filter.label), ['Sve', 'Sa prekršajima', 'Sa ograničenjima', 'Usklađene']);
  assert.equal(summarizeCompliance([], 0).at(-1).label, 'Ukupno prekršaja');
  assert.match(renderInRouter(React.createElement(OwnedLink, { owned: false, to: '/x' }, 'Grad')), /title="Tuđa država"/);
});

test('nijedan od popravljenih fajlova nema stari tekst bez dijakritika', () => {
  const stale = /Stize pri|Placa se pri|obracuna|Nas dug|Tudja drzava|odavde ste dosli|najveceg grada|'Clanstvo'|prekrsaj|ogranicenjima|Uskladjene|Pretrazi clanicu|Zamenjene|uplacen|Sledeca|pomerene|vraca placeno|nepredate vrednosti/;
  for (const path of [
    'utils/stateMoneyFlowUi.js', 'components/state/economy/StateMoneyFlowView.jsx', 'components/multiplayer/OwnedLink.jsx',
    'components/state/StateCityTile.jsx', 'utils/unTimelineUi.js', 'utils/unComplianceUi.js', 'utils/unResolutionArchiveUi.js',
    'utils/unMembersUi.js', 'components/UnComplianceTab.jsx', 'components/UnMembersGrid.jsx', 'hooks/useContractActions.js'
  ]) {
    const visible = readFileSync(source(path), 'utf8').split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');
    assert.doesNotMatch(visible, stale, path);
  }
});

// REQ-SW-1226 (Issue #599): preostali tekstovi budžeta, kredita, UN-a i direktive ministra su sa dijakriticima.
test('preostali fajlovi nemaju stari tekst bez dijakritika', () => {
  const stale = /Budzet|budzet|sljedeceg|obracun|odrzavanj|Sta drzava|Sta drugi|otplacen|otplacuje|placamo|Tudja|Tudje|otvaras|vidis|Prekrsaj|prekrsaja|Clanstvo|trazi clanstvo|Uskladjena|Najvise|Cim stigne|trosi|Ukljuci|Prosli potez|ne potrosi|Sacuvaj|Ponisti/;
  for (const path of [
    'components/state/StateBudgetPotsCard.jsx', 'components/state/StateLoansCard.jsx', 'components/multiplayer/OwnedEntityRoute.jsx',
    'components/UnMemberCard.jsx', 'components/companies/CompanyOverviewSection.jsx', 'components/ArmyWeaponModernizeModal.jsx',
    'components/ArmyPurchaseDetailsPreview.jsx', 'utils/diplomaticStateUi.js', 'utils/turnTransitionUi.js', 'utils/unOverviewUi.js',
    'utils/memberRightsUi.js', 'utils/ministryDirectiveUi.js', 'components/government/directive/MinistryManagementSection.jsx',
    '../../shared/confederation/rightsAnswerDetail.js'
  ]) {
    const visible = readFileSync(source(path), 'utf8').split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');
    assert.doesNotMatch(visible, stale, path);
  }
});

// REQ-SW-1230 (Issue #603): Knjiga države, vojni budžet, direktiva ministra i UN; širi pregled cijelog frontend/src.
test('ispravljeni fajlovi nemaju stari tekst bez dijakritika ni ekavicu', () => {
  const stale = /Od cega|Na sta drzava|Prosli potez|prosli potez|Potroseno|potroseno|Raspolozivo|Sta bih uradio|Nista - stanje|cim UN|rodjene|iskljucena|Placanja UN|odrzavanje univerziteta|Nesacuvane|Ne ulaze gde|\.replace\('Budzet'/;
  for (const path of [
    'components/state/StateLedgerView.jsx', 'components/state/economy/StateLastTurnSpendCard.jsx', 'components/state/economy/StateLastTurnSpendDetail.jsx',
    'components/army/general/GeneralOptionDetail.jsx', 'components/army/general/GeneralOptionList.jsx', 'components/government/mandate/MandateOptionDetails.jsx',
    '../../shared/military/generalOptions.js', '../../shared/military/generalStyles.js', 'utils/armyGeneralUi.js',
    'components/state/armyBudget/ArmyBudgetCard.jsx', 'components/state/armyBudget/ArmyBudgetsPanel.jsx', 'components/UnComplianceTab.jsx',
    'components/state/StateUnPaymentsCard.jsx', 'utils/ministryDirectiveText.js', 'utils/ministryDirectiveUi.js', 'utils/stateBudgetPotsUi.js',
    'utils/armyBudgetOwnerUi.js', 'utils/stateBudgetSpendUi.js', 'utils/marketScreenUi.js'
  ]) {
    const visible = readFileSync(source(path), 'utf8').split('\n').filter((line) => !line.trim().startsWith('//')).join('\n');
    assert.doesNotMatch(visible, stale, path);
  }
});

test('oznaka budžeta kupca dolazi sa dijakriticima bez zaobilaznog zamjenjivanja', () => {
  const { buildBuyerFacts } = load('utils/marketScreenUi.js');
  assert.equal(buildBuyerFacts({ budget: 1, budgetLabel: 'Budžet Vojska' })[0].label, 'Budžet Vojska');
  const server = readFileSync(fileURLToPath(new URL('../../src/services/companies/marketOfferReadService.js', import.meta.url)), 'utf8');
  assert.match(server, /'Budžet' : 'Budžet Vojska'/);
});

const listSources = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  if (statSync(path).isDirectory()) return listSources(path);
  return /\.jsx?$/.test(name) ? [path] : [];
});
const withoutComments = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').split('\n').filter((line) => !line.trim().startsWith('//')).map((line) => line.replace(/\s\/\/ .*$/, '')).join('\n');

test('nijedan fajl u frontend/src nema česte oblike bez dijakritika', () => {
  const stale = /Od cega|Na sta drzava|[Pp]rosli potez|[Pp]otroseno|Raspolozivo za|Placanja UN|cim UN dobije|odrzavanje univerziteta|Ne ulaze gde|iskljucena grada|[Bb]udzeti vojski|Budzet (vojske|Vojska|drzave)|Nesacuvane|Sta bih uradio|Clanica je (iskljucena|istupila)/;
  const offenders = listSources(source('')).filter((path) => stale.test(withoutComments(readFileSync(path, 'utf8'))));
  assert.deepEqual(offenders.map((path) => path.slice(source('').length)), []);
});

// REQ-SW-1233 (Issue #606): u string literalima i JSX tekstu cijelog frontend/src nema očišćenih oblika bez dijakritika.
test('frontend/src nema očišćene oblike bez dijakritika ni ekavicu u prikazanom tekstu', () => {
  const stale = /\b(?:[Dd]rzav\w*|[Bb]udzet\w*|Sacuvaj|Cuvanje|obracun\w*|[Oo]drzavanj\w*|[Rr]odjen\w*|[Nn]erasporedjen\w*|[Ss]ledec\w*|[Cc]lanic\w*|naoruzanj\w*|[Zz]avrsen\w*|[Kk]olicin\w*|[Pp]osalji|[Pp]orudzbin\w*|[Tt]rziste|[Pp]odrzava\w*)\b/;
  const strings = /(['"`])(?:\\.|(?!\1).)*\1|>[^<>{}]+</g;
  const offenders = listSources(source('')).filter((path) => {
    const text = withoutComments(readFileSync(path, 'utf8'));
    return (text.match(strings) ?? []).some((literal) => /\s|^['"`][A-Z]/.test(literal) && stale.test(literal));
  });
  assert.deepEqual(offenders.map((path) => path.slice(source('').length)), []);
});
