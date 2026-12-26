import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (rel) => readFileSync(join(root, rel), 'utf8');
const COMPANIES_DIR = 'frontend/src/components/companies';
const SCOPE = [
  ...readdirSync(join(root, COMPANIES_DIR)).filter((name) => name.endsWith('.jsx')).map((name) => `${COMPANIES_DIR}/${name}`),
  ...readdirSync(join(root, COMPANIES_DIR, 'desk')).map((name) => `${COMPANIES_DIR}/desk/${name}`),
  'frontend/src/pages/SimulationCompaniesPage.jsx'
];

// Task 39 / REQ-SW-633: kompanije na UI kitu.

test('scope 39 obuhvata sve company komponente', () => {
  assert.ok(SCOPE.length > 25);
});

test('company komponente nemaju stare klase ni rucne tabele', () => {
  const banned = /\b(panel-card|muted-text|form-message|simulation-form|form-actions|form-grid|empty-state|dash-subhead)\b/;
  for (const rel of SCOPE) {
    const source = read(rel);
    assert.equal(banned.test(source), false, `${rel} ima zabranjenu klasu`);
    assert.equal(/<table\b/.test(source), false, `${rel} ima rucnu tabelu`);
    assert.equal(/style=\{\{[^}]*(width|height|left)/.test(source), false, `${rel} ima inline traku`);
  }
});

test('CompanyDetailView ima DossierHeader i GameTabs', () => {
  const detail = read(`${COMPANIES_DIR}/CompanyDetailView.jsx`);
  assert.match(detail, /DossierHeader/);
  assert.match(detail, /GameTabs/);
  assert.match(detail, /CompanyStatusChip/);
  assert.equal(/companies-sections|aria-pressed/.test(detail), false);
});

test('CompaniesView koristi GameTabs i ErrorState', () => {
  const view = read(`${COMPANIES_DIR}/CompaniesView.jsx`);
  assert.match(view, /GameTabs/);
  assert.match(view, /ErrorState/);
  assert.equal(/<Link\b/.test(view), false);
});

test('statistika kompanija koristi GamePanel i stanja kita', () => {
  const stats = read(`${COMPANIES_DIR}/CompaniesStatisticsView.jsx`);
  for (const name of ['GamePanel', 'EmptyState', 'ErrorState', 'LoadingState']) assert.match(stats, new RegExp(name));
  assert.match(read(`${COMPANIES_DIR}/CompanyBusinessTable.jsx`), /DataTable/);
});

test('industrija: kartica je GamePanel article, rang lista je DataTable, disclosure GamePanel', () => {
  assert.match(read(`${COMPANIES_DIR}/IndustryCompanyCard.jsx`), /GamePanel as="article"/);
  assert.match(read(`${COMPANIES_DIR}/IndustryCompanyCard.jsx`), /FillBar/);
  assert.match(read(`${COMPANIES_DIR}/IndustryRankingTable.jsx`), /DataTable/);
  const overview = read(`${COMPANIES_DIR}/IndustryOverview.jsx`);
  assert.match(overview, /IndustryRankingTable/);
  assert.match(overview, /GamePanel as="details"/);
});

test('sekcije detalja koriste DataTable umjesto rucnih tabela', () => {
  for (const name of [
    'CompanyOverviewSection', 'CompanyProductionSection', 'CompanyDevelopmentSection', 'CompanyFinanceSection',
    'CompanyDecisionLog', 'CompanyLearningPanels', 'CompanyParametersTable', 'CompanyGoalsEditor'
  ]) {
    assert.match(read(`${COMPANIES_DIR}/${name}.jsx`), /DataTable/, name);
  }
  assert.match(read(`${COMPANIES_DIR}/CompanyDevelopmentSection.jsx`), /FillBar/);
});

test('GM forme su GamePanel forme sa kit klasama', () => {
  for (const name of ['CompanyGmForms', 'MarketPolicyEditor', 'CompanyGoalsEditor']) {
    const source = read(`${COMPANIES_DIR}/${name}.jsx`);
    assert.match(source, /GamePanel as="form"/, name);
    assert.match(source, /co-actions/, name);
  }
});

test('CSS kompanija je ravan i bez panel-card zavisnosti', () => {
  const css = ['simulation-companies.css', 'simulation-companies-products.css'].map((name) => read(`frontend/src/styles/${name}`)).join('\n');
  assert.equal(/999px/.test(css), false);
  assert.equal(/panel-card/.test(css), false);
  assert.match(read('frontend/src/styles/global.css'), /simulation-companies-products\.css/);
});
