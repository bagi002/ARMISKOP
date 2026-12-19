import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from './frontendRenderHarness.js';

// REQ-SW-1222 (Issue #595): tekst za igrača na Toku novca, UN-u, gradovima i ugovorima je sa dijakriticima.
const source = (path) => fileURLToPath(new URL(`../../frontend/src/${path}`, import.meta.url));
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
