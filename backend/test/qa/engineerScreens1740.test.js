import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1740..1746: registar inženjera, razvojne kompanije i izvještaj poteza.
const { filterEngineers, readEngineerFilters } = await import('../../../frontend/src/utils/engineerFilters.js');
const { summarizeEngineerPlaces, engineerFilterPerkLabel } = await import('../../../frontend/src/utils/engineerPlaceUi.js');
const { filterDevelopmentCompanies, summarizeDevelopmentByState } = await import('../../../frontend/src/utils/developmentCompaniesUi.js');
const { buildReportView } = await import('../../../frontend/src/utils/turnReport/turnReportView.js');
const load = (path) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url))).default;
const EngineersSidePanel = load('components/education/EngineersSidePanel.jsx');

const engineer = (id, extra) => ({
  id, fullName: `Inženjer ${id}`, level: 5, progressPercent: 0, status: 'employed', profession: 'industry',
  workStateId: 1, homeStateId: 1, remainingTurns: 20, perkDossier: { entries: [] }, ...extra
});
const ENGINEERS = [
  engineer(1, { workplaceKind: 'factory' }),
  engineer(2, { workplaceKind: 'science', profession: 'computing', perkDossier: { entries: [{ key: 'researcher' }] } }),
  engineer(3, { workplaceKind: 'development' }),
  engineer(4, { workplaceKind: 'unemployed', status: 'unemployed', profession: 'medicine' })
];
const ids = (search) => filterEngineers(ENGINEERS, readEngineerFilters(new URLSearchParams(search))).map((entry) => entry.id);

test('filteri po struci, vrsti mjesta i perku sa posla', () => {
  assert.deepEqual(ids('profession=computing'), [2]);
  assert.deepEqual(ids('kind=development'), [3]);
  assert.deepEqual(ids('kind=unemployed'), [4]);
  assert.deepEqual(ids('perk=work%3Aresearcher'), [2]);
  assert.equal(engineerFilterPerkLabel('work:researcher'), 'Istraživač');
  assert.equal(engineerFilterPerkLabel('ministry:finance'), null);
});

test('desna ploča broji po mjestu i struci i ne nudi radnju nad pojedinim inženjerom', () => {
  const summary = summarizeEngineerPlaces(ENGINEERS);
  assert.equal(summary.free, 1);
  assert.equal(summary.kinds.reduce((sum, kind) => sum + kind.count, 0), 4);
  const html = renderInRouter(React.createElement(EngineersSidePanel, { simulationId: 7, engineers: ENGINEERS, filters: {}, onFilter() {} }));
  for (const text of ['Gdje su inženjeri', 'Šta bi otvorilo posao (1 bez posla)', 'Razvojna kompanija', '/simulations/7/universities']) {
    assert.ok(html.includes(text), text);
  }
  assert.doesNotMatch(html, /Rasporedi|Premjesti|Zaposli ga/);
});

test('razvojne kompanije se grupišu po državama i filtriraju po vrsti', () => {
  const company = (id, stateId, stateName, income, typeKey = 'design_bureau') => (
    { id, stateId, stateName, income, typeKey, name: `Biro ${id}`, cityName: 'Grad', filledSeats: 2, seats: 5 });
  const companies = [company(1, 2, 'Sever', 10), company(2, 1, 'Jug', 5, 'engineering_bureau'), company(3, 2, 'Sever', 30)];
  assert.deepEqual(filterDevelopmentCompanies(companies, { query: '', type: '' }).map((entry) => entry.id), [2, 3, 1]);
  assert.deepEqual(filterDevelopmentCompanies(companies, { query: '', type: 'engineering_bureau' }).map((entry) => entry.id), [2]);
  assert.deepEqual(summarizeDevelopmentByState(companies).map(({ name, count, filled, income }) => [name, count, filled, income]),
    [['Sever', 2, 4, 40], ['Jug', 1, 2, 5]]);
});

test('izgubljen nivo tehnologije u izvještaju nosi državu, da se otvori njena Nauka', () => {
  const report = {
    states: [{ id: 3, name: 'Sever', spent: [], expired: [], metrics: [], technology: [{ key: 'industry', label: 'Industrija', before: 2, after: 1 }] }]
  };
  const [row] = buildReportView(report).technology;
  assert.equal(row.stateId, 3);
  assert.equal(row.tone, 'bad');
});

test('Vlada kaže ko bira granu i upozorava na plafon i pad nivoa', async () => {
  const { summarizeScienceBranches } = await import('../../../frontend/src/utils/scienceBriefUi.js');
  const branch = { key: 'industry', label: 'Industrija', level: 8, plateauLevel: 8, isNearPlateau: true, isHeld: false };
  const view = summarizeScienceBranches({ branches: [branch], centers: [{ branch: 'industry', isGovernmentLed: true }] });
  assert.equal(view.chooser, 'Granu svakog centra bira premijer.');
  assert.equal(view.rows[0].warnings.length, 2);
  assert.match(view.rows[0].warnings[1], /Plafon/);
  const mixed = summarizeScienceBranches({ branches: [branch], centers: [{ branch: 'industry', isGovernmentLed: true }, { branch: 'industry' }] });
  assert.match(mixed.chooser, /za 1 od 2 centara/);
});
