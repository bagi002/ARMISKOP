import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// "Moja drzava": zaglavlje, navigacija sekcija i sve sekcije se renderuju sa stvarnim podacima API-ja (REQ-SW-621).
process.env.ARMISKOP_DB_PATH = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'armiskop-state-shell-')), 'shell.sqlite');

const { initializeDatabase } = await import('../../src/config/database.js');
const { default: app } = await import('../../src/app.js');
await initializeDatabase();
const server = app.listen(0);
const apiUrl = `http://127.0.0.1:${server.address().port}/api`;
test.after(() => server.close());

const fromFrontend = (relative) => fileURLToPath(new URL(`../../../frontend/src/${relative}`, import.meta.url));
const Header = loadFrontendModule(fromFrontend('components/state/StateCommandHeader.jsx')).default;
const Nav = loadFrontendModule(fromFrontend('components/state/StateSectionNav.jsx')).default;
const SectionView = loadFrontendModule(fromFrontend('components/state/StateSectionView.jsx')).default;
const sectionsUi = loadFrontendModule(fromFrontend('utils/stateSectionsUi.js'));
const headerUi = loadFrontendModule(fromFrontend('utils/stateCommandHeaderUi.js'));
const economyUi = loadFrontendModule(fromFrontend('utils/stateEconomyViewUi.js'));

async function get(url) {
  const response = await fetch(`${apiUrl}${url}`);
  const json = await response.json();
  assert.equal(response.status, 200, JSON.stringify(json));
  return json.data;
}

async function loadState() {
  const response = await fetch(`${apiUrl}/simulations`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ mapTemplateId: 'balkan-1950', mode: 'gm' }) });
  const simulation = (await response.json()).data;
  const serbia = simulation.states.find((state) => state.name === 'NR Srbija');
  const record = await get(`/simulations/${simulation.id}/states/${serbia.id}/economy`);
  const finances = await get(`/simulations/${simulation.id}/states/${serbia.id}/finances`);
  return { simulationId: String(simulation.id), stateId: String(serbia.id), record, finances };
}

test('zaglavlje, navigacija i svaka sekcija se renderuju bez greške', async () => {
  const { simulationId, stateId, record, finances } = await loadState();
  const settlement = economyUi.resolveSettlement(finances);
  const sections = sectionsUi.buildStateSections({ ...record, canUseGmTools: true, settlementAfter: settlement.after });
  const tiles = headerUi.buildCommandTiles({ state: record.state, settlement });

  const header = renderInRouter(React.createElement(Header, { simulationId, state: record.state, isMine: false, tiles }));
  assert.match(header, /NR Srbija/);
  assert.match(header, /Budžet poslije obračuna/);
  assert.match(header, />Budžet</, 'GM vidi i budžet države, jer HUD nosi ukupan budžet');
  assert.match(header, /Članica konfederacije/);
  assert.doesNotMatch(header, /Uredi/, 'bez GM alata nema Uredi');
  assert.doesNotMatch(header, /Test/, 'ime partije je u HUD-u');

  const owned = [{ id: Number(stateId), name: 'NR Srbija', to: '/a', isCurrent: true }, { id: 1, name: 'FNRJ', to: '/simulations/1/states/1', isCurrent: false }];
  const mine = renderInRouter(React.createElement(Header, {
    simulationId, state: record.state, isMine: true, ownedLinks: owned, mapReturnTo: '/simulations/1/map',
    tiles: headerUi.buildCommandTiles({ state: record.state, settlement, showBudget: false })
  }));
  assert.match(mine, /Moja država/);
  assert.doesNotMatch(mine, />Budžet</, 'budžet moje države je samo u HUD-u');
  assert.match(mine, /Vodiš i[\s\S]*href="\/simulations\/1\/states\/1"[^>]*>FNRJ/);
  assert.match(mine, /href="\/simulations\/1\/map"[^>]*>Nazad na mapu/);

  const nav = renderInRouter(React.createElement(Nav, {
    groups: sectionsUi.groupStateSections(sections), activeKey: 'economy', onSelect() {}, 'data-tour': 'page-state-rail'
  }));
  assert.match(nav, /aria-current="page"[^>]*>.*Ekonomija/s);
  assert.match(nav, /data-tour="page-state-rail"/);
  assert.match(nav, /aria-keyshortcuts="Alt\+1"/);
  for (const label of ['Komanda', 'Država', 'Teritorija', 'Sila']) assert.match(nav, new RegExp(`role="group" aria-label="${label}"`));

  const financesState = { record: finances, error: '', reload() {} };
  const manage = { busyAction: '', onEdit: null, isOpeningEditor: false, onRefresh() {}, onInvestInfrastructure() {}, onInvestFactories() {}, onChangeCapital() {} };
  for (const section of sections) {
    const html = renderInRouter(React.createElement(SectionView, {
      section, simulationId, stateId, record, finances: financesState, summary: null, summaryError: '', isMine: section.key === 'overview',
      manage, canManage: true, onOpenSection() {}
    }), `/simulations/${simulationId}/states/${stateId}`);
    assert.match(html, new RegExp(`sc-section-${section.key}`), section.key);
    assert.match(html, new RegExp(section.label), section.key);
  }
});

test('Pregled (REQ-SW-622): odluke, novac, trendovi, mini mapa i ratovi/odnosi sa stvarnim podacima', async () => {
  const { simulationId, stateId, record, finances } = await loadState();
  const Overview = loadFrontendModule(fromFrontend('components/state/StateOverviewTab.jsx')).default;
  const Territory = loadFrontendModule(fromFrontend('components/state/overview/StateTerritoryCard.jsx')).default;
  const Standing = loadFrontendModule(fromFrontend('components/state/overview/StateStandingCard.jsx')).default;
  const standingUi = loadFrontendModule(fromFrontend('utils/stateStandingUi.js'));
  const overview = renderInRouter(React.createElement(Overview, {
    simulationId, record, finances: { record: finances, error: '', reload() {} }, statistics: null, onOpenSection() {}
  }));
  for (const text of ['Odluke i upozorenja', 'Novac ovog obračuna', 'Budžet poslije obračuna', 'Stanovnici', 'Indeks znanja', 'BDP po stanovniku', 'Moja teritorija', 'Ratovi i odnosi']) {
    assert.match(overview, new RegExp(text), text);
  }

  const mapRecord = await get(`/simulations/${simulationId}/map`);
  const territory = renderInRouter(React.createElement(Territory, { simulationId, mapRecord, state: record.state, stateColor: '#336699' }));
  assert.match(territory, /class="so-minimap"/);
  assert.match(territory, /so-minimap-mine/);
  assert.match(territory, /so-minimap-capital/);

  const relations = await get(`/simulations/${simulationId}/diplomacy/states/${stateId}`);
  const standing = standingUi.buildStateStanding({ wars: [], relations: relations.relations, treaties: relations.treaties, state: record.state, simulationId });
  const standingHtml = renderInRouter(React.createElement(Standing, { standing, isLoading: false, onOpenSection() {} }));
  assert.match(standingHtml, /Država nije u ratu/);
  assert.match(standingHtml, /Najbolji odnos/);
});

test('Ekonomija (REQ-SW-623): svaka tema se renderuje sa stvarnim finansijama, stari ?view= radi', async () => {
  const { simulationId, stateId, finances } = await loadState();
  const Economy = loadFrontendModule(fromFrontend('components/state/StateEconomyTab.jsx')).default;
  const render = (search) => renderInRouter(React.createElement(Economy, { simulationId, stateId, finances: { record: finances, error: '', reload() {} } }),
    `/simulations/${simulationId}/states/${stateId}?tab=economy${search}`);
  const expectations = {
    '': /Stiže pri obračunu[\s\S]*Prihodi i rashodi[\s\S]*Na šta država troši/,
    '&view=income': /Od čega država zarađuje/,
    '&view=budgets': /Raspodjela priliva/,
    '&view=loans': /Šta država otplaćuje/,
    '&view=obligations': /Plaćanja UN/
  };
  for (const [search, pattern] of Object.entries(expectations)) {
    const html = render(search);
    assert.match(html, pattern, search || 'tok novca');
    assert.match(html, /Saldo obračuna/);
  }
});

test('Vlada (REQ-SW-624): odluke kao kartice sa akcijama, kabinet, smjernice resora, istorija i kandidati sa stvarnim podacima', async () => {
  const { simulationId, stateId } = await loadState();
  const government = await get(`/simulations/${simulationId}/states/${stateId}/government`);
  assert.ok(Array.isArray(government.recentDecisions), 'zapis vlade nosi riješene odluke za istoriju resora');
  const cabinetUi = loadFrontendModule(fromFrontend('utils/governmentCabinetUi.js'));
  const Board = loadFrontendModule(fromFrontend('components/government/cabinet/CabinetBoard.jsx')).default;
  const Decisions = loadFrontendModule(fromFrontend('components/government/PendingDecisionsBar.jsx')).default;
  const Picker = loadFrontendModule(fromFrontend('components/government/CandidatePicker.jsx')).default;
  const Option = loadFrontendModule(fromFrontend('components/government/mandate/MandateOptionCard.jsx')).default;
  const Timeline = loadFrontendModule(fromFrontend('components/government/mandate/MinistryTimeline.jsx')).default;

  const board = renderInRouter(React.createElement(Board, { cabinet: cabinetUi.buildCabinet(government, { showControl: true }), bonusTexts: government.bonusTexts, canEdit: true, onOpen() {} }));
  assert.equal((board.match(/class="gov-seat[ "]/g) ?? []).length, government.posts.length);
  assert.match(board, /is-premier/);
  assert.match(board, /gov-chart-branch/);
  assert.match(board, />Imenuj</);
  assert.match(board, /Igrač/);

  const calm = renderInRouter(React.createElement(Decisions, { simulationId, stateId, record: government, canEdit: true }));
  assert.match(calm, /Nijedna odluka ne čeka premijera/);
  const decision = { id: 1, post: 'foreign', optionKey: null, kind: 'confederation_rights_demand', summary: 'Republika traži prava', payload: { contributionPercent: 10 }, expiresTurn: government.turnNumber };
  const withDecision = renderInRouter(React.createElement(Decisions, { simulationId, stateId, record: { ...government, pendingDecisions: [decision] }, canEdit: true }));
  for (const text of ['Odluke koje čekaju premijera', 'Republika traži prava', 'Rok: ovaj potez', 'Prihvati', 'Kontra', 'Odbij']) assert.match(withDecision, new RegExp(text), text);

  const mandate = await get(`/simulations/${simulationId}/states/${stateId}/government/mandates/industry`);
  const option = renderInRouter(React.createElement('ul', null, React.createElement(Option, { option: mandate.options[0], canEdit: true, busy: false, expanded: false, onToggle() {}, onExpand() {} })));
  assert.match(option, /Ulaganje u fabrike[\s\S]*Isključeno[\s\S]*Uključi i podesi/);
  const timeline = renderInRouter(React.createElement(Timeline, { changes: mandate.changes, decisions: government.recentDecisions, post: 'industry' }));
  assert.match(timeline, /Resor još nema istoriju/);

  const picker = renderInRouter(React.createElement(Picker, { record: government, post: government.posts[1], busy: false, onPick() {}, onBack() {} }));
  assert.match(picker, /nema slobodnih inženjera/);
});

test('vlasnik članice pristupa pregovorima kroz Odnose bez GM alata', async () => {
  const { simulationId, stateId, record } = await loadState();
  const sections = sectionsUi.buildStateSections({ ...record, canUseGmTools: false });
  assert.ok(record.state.confederation);
  assert.equal(sectionsUi.findSection(sections, 'manage'), null);

  const section = sectionsUi.findSection(sections, 'relations');
  const render = (isMine, canUseGmTools = false) => renderInRouter(React.createElement(SectionView, {
    section, simulationId, stateId, record, isMine, canUseGmTools, manage: { onRefresh() {} }
  }), `/simulations/${simulationId}/states/${stateId}?tab=relations`);

  assert.match(render(true), /Mirno raspuštanje konfederacije/);
  assert.match(render(false, true), /Mirno raspuštanje konfederacije/);
  assert.doesNotMatch(render(false), /Mirno raspuštanje konfederacije/);
});
