import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1285: prikaz se bira po modulu, uz istu adresu i podatke, a novi prikaz čuva svaki podatak i radnju postojećeg.
const src = (path) => fileURLToPath(new URL(`../../../frontend/src/${path}`, import.meta.url));
const load = (path) => loadFrontendModule(src(path));
const modules = load('utils/uiModules.js');
const Workspace = load('components/diplomacy/relations/RelationsWorkspace.jsx').default;
const { UiStyleProvider } = load('context/UiStyleContext.jsx');
const { describeOfferOutcome, describeRelationStatus, nextColumnSort, resolveColumnSort } = load('utils/relationsDeskUi.js');
const { RELATION_SORTS } = load('utils/relationsUi.js');
const { buildDeskEntries } = load('utils/deskNavUi.js');
const { buildRailGroups } = load('utils/gameShellUi.js');
const shell = load('utils/shellStyle.js');
const h = React.createElement;

test('izbor po modulu: početno Komandni sto, pamti se i vraća, nepoznat modul se ne uključuje', () => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map();
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: { getItem: (key) => store.get(key) ?? null, setItem: (key, value) => store.set(key, value) } });
  try {
    modules.installUiModules();
    assert.equal(modules.getModuleView('relations'), 'komanda');
    let calls = 0;
    const stop = modules.subscribeUiModules(() => { calls += 1; });
    assert.equal(modules.toggleModuleView('relations'), 'postojeci');
    modules.installUiModules();
    assert.equal(modules.getModuleView('relations'), 'postojeci');
    assert.equal(modules.toggleModuleView('relations'), 'komanda');
    assert.equal(calls, 2);
    stop();
    assert.equal(modules.setModuleView('nepoznat', 'komanda'), 'postojeci');
    for (const broken of ['{', 'null', '{"relations":"x"}']) {
      store.set(modules.UI_MODULES_STORAGE_KEY, broken);
      modules.installUiModules();
      assert.equal(modules.getModuleView('relations'), 'komanda', broken);
    }
  } finally {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  }
});

// Dvije države sa svim vrstama podataka koje kartica prikazuje.
const treaty = (id, kind, other, extra = {}) => ({ id, kind, status: 'active', stateAId: 1, stateBId: other, startTurn: 1, endTurn: 12, noticeTurn: null, terms: { durationTurns: 8, direction: 'mutual' }, ...extra });
const offer = (id, from, to, extra = {}) => ({ id, kind: 'trade', status: 'pending', fromStateId: from, toStateId: to, deadlineTurn: 11, terms: { durationTurns: 9 }, ...extra });
const unification = (id, host, absorbed) => ({ id, status: 'pending', hostStateId: host, absorbedStateId: absorbed, hostName: `Država ${host}`, absorbedName: `Država ${absorbed}`, deadlineTurn: 12 });
const forecast = { change: -1.5, decay: -2, treaties: 0.5 };
const STATES = [1, 2, 3].map((id) => ({ id, name: `Država ${id}` }));
const RECORD = {
  turnNumber: 10, state: { id: 1, name: 'Država 1', reputation: 77 }, states: STATES, formerStates: [],
  relations: [
    { stateId: 2, name: 'Država 2', value: -40, reputation: 55, color: '#123456', forecast, isNeighbor: true, warIds: [7], confederationWarIds: [8], embassy: { level: 2, diplomats: 3 }, confederationLink: 'sibling' },
    { stateId: 3, name: 'Država 3', value: 60, reputation: 90, forecast, sharedWarIds: [7], embassyBlocker: 'Nema dovoljno novca' }
  ],
  treaties: [treaty(1, 'trade', 3), treaty(2, 'alliance', 3, { endTurn: null }), treaty(3, 'passage', 2, { status: 'expired' })],
  offers: [offer(1, 2, 1), offer(2, 1, 3), offer(3, 3, 1, { status: 'rejected', resultNote: 'Bez dogovora' })],
  unifications: [unification(4, 2, 1), unification(5, 1, 3)],
  unificationOptions: [{ stateId: 2, blocker: 'Države su u ratu' }, { stateId: 3, blocker: null }],
  casusBelli: [{ holderStateId: 1, againstStateId: 2, turnNumber: 9, reason: 'Odbijen ultimatum' }],
  awaiting: { decisions: [{ id: 6, kind: 'credit_offer', summary: 'Kredit od Države 2', expiresTurn: 11, counterpartId: 2 }], negotiations: [{ id: 9, warName: 'Rat za rijeku' }] },
  wars: [{ warId: 7, name: 'Rat za rijeku', startTurn: 4, enemyNames: ['Država 2'] }],
  confederationWars: [{ warId: 8, name: 'Savezni rat', startTurn: 5, enemyNames: ['Država 2'] }],
  pairEvents: [{ id: 1, kind: 'grant', stateAId: 2, stateBId: 1, turnNumber: 3, relationDelta: 4, note: 'Pomoć' }],
  events: [{ id: 1, kind: 'grant', stateAId: 2, stateBId: 1, turnNumber: 3, relationDelta: 4, note: 'Pomoć' }], hostedEmbassies: []
};
const ACCESS = { usesSeats: true, player: { id: 5 }, ownsState: (id) => id === 1, ownedStates: [{ id: 1, name: 'Država 1' }], canUseGmTools: false, status: { proposals: [] } };
const noop = () => {};
const HANDLERS = { openForm: noop, reload: noop, answerOffer: noop, answerUnification: noop, cancelAlliance: noop };

const TEXT = (value) => value.replace(/<[^>]+>/g, ' ').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();
function collect(desk, canAct) {
  const render = (query) => renderInRouter(h(UiStyleProvider, { value: desk ? 'komanda' : null }, h(Workspace, {
    simulationId: '1', stateId: 1, record: RECORD, access: ACCESS, canAct, busy: false, handlers: HANDLERS, desk, dissolution: desk ? 'RASPUŠTANJE' : null
  })), `/simulations/1/states/1?tab=relations${query}`);
  // Komandni sto isti sadržaj ima u odjeljcima dosijea svake države (REQ-SW-1364).
  const dossiers = [2, 3].flatMap((id) => ['relation', 'treaties', 'embassy', 'kin', 'history'].map((section) => `&with=${id}&section=${section}`));
  const pages = (desk ? [...dossiers, '&panel=talks', '&filter=embassies', '&panel=archive', '&panel=dissolution']
    : ['&with=2', '&with=3', '&panel=talks', '&panel=embassies', '&panel=kin', '&panel=archive']).map(render);
  const html = pages.join('\n');
  return {
    pages, html, text: TEXT(html),
    actions: new Set([...html.matchAll(/<(button|a)\b[^>]*>([\s\S]*?)<\/\1>/g)].filter((match) => !/rel-row/.test(match[0].slice(0, 80))).map((match) => TEXT(match[2]))),
    // Spisak država u postojećem prikazu vlasništvo čita iz konteksta (u testu GM), pa veza ambasade nosi i tab.
    links: new Set([...html.matchAll(/href="([^"]+)"/g)].map((match) => match[1].replace('tab=relations&amp;from=', 'from='))),
    texts: new Set([...html.matchAll(/>([^<>]+)</g)].map((match) => match[1].trim()).filter(Boolean))
  };
}

// Isti podatak, drugačije napisan: [postojeći natpis, izraz koji ga nosi u novom prikazu].
const SAME_FACT = new Map([
  ['Čeka tvoj odgovor: 4', /role="tab"[^>]*>Pregovori<span[^>]*>4<\/span>/],
  ['Poslato, čeka drugu stranu (2)', /Čeka drugu stranu\s*<span>2<\/span>/], ['Pregled', /Gdje stojimo/],
  ['Ponude na čekanju: 4', /Ponude na čekanju\s*<span>4<\/span>/], ['Ukupno: 1', /Ima ambasadu\s*(?:<!-- -->)?\s*<b>1</],
  ['Ambasade', /role="tab"[^>]*>Ambasada/], ['Ambasade ove države u svijetu', /Ima ambasadu/], ['nivo 2 · diplomata 3', /Naša: nivo 2, diplomata 3/],
  // Strane ambasade se čitaju po državi: svaki dosije kaže ima li je ta država kod nas.
  ...['Ambasada: 0 · diplomata: 0', 'Strane ambasade u mojoj državi', 'Strane ambasade: Država 1', 'Nema stranih ambasada',
    'Kada druga država izgradi ambasadu ovdje, vidjećeš je sa njenim diplomatama.'].map((text) => [text, /nema ambasadu kod nas\./]),
  ['Vodi', /Učitavanje ambasade/], ['Odluke', /role="tab"[^>]*>Sunarodnici/], ['Sunarodnici u drugim državama', /role="tab"[^>]*>Sunarodnici/],
  ['Izvještaj', /Završeni predmeti/],
  ['Države', /Odnosi/], ['Saveznici 1', /Saveznici 1/], ['Važno prvo', /title="Važno prvo: rat, rokovi, pa sporazumi"/],
  ['Najbolji odnos', /title="Najbolji ili najgori odnos prvo"/], ['Najgori odnos', /title="Najbolji ili najgori odnos prvo"/],
  ['Najveća promjena', /title="Najveća promjena prvo"/], ['Ime', /title="Poredaj po imenu"/],
  ['reputacija', /Reputacija 55\./], ['55', /Reputacija 55\./], ['90', /Reputacija 90\./], ['reputacija 55', /Reputacija 55\./], ['reputacija 90', /Reputacija 90\./],
  ['Hladni', /Hladni odnosi\./], ['Prijateljski', /Prijateljski odnosi\./], ['-40', /−40/], ['▼ -1,5', /−1,5/], ['Sljedeći potez -1,5', /Sljedeći potez<\/span><b[^>]*>−1,5/],
  ['blijedi ka nuli -2', /blijedi ka nuli<\/span><b>−2/], ['sporazumi +0,5', /sporazumi<\/span><b>\+0,5/], ['Amb. 2', /Ambasada nivo 2/],
  ['Trgovinski sporazum · do P12', /Trgovinski sporazum[\s\S]{0,60}do poteza 12/], ['Sporazumi', /Na snazi/], ['Čeka odgovor', /Čeka (tebe|odgovor)/],
  ['Čeka odgovor ×3', /Čeka (tebe|odgovor) ×3/], ['Čeka odgovor ×2', /Čeka (tebe|odgovor) ×2/], ['Zašto je odnos ovakav', /Posljednji događaji/], ['P3', /potez 3/], ['Rat', /Rat i povodi/],
  ['Poslato 2', /Čeka odgovor<!-- --> do poteza|Čeka odgovor do poteza/], ['Aktivan', /Na snazi/], ['Nema aktivnih sporazuma.', /Nema sporazuma na snazi\./],
  ['Još nema događaja između ove dvije države.', /Još nema zapisa\./], ['Država 2 · Pomoć', /Pomoć<small>Grant · Država 2/], ['Država 1 - Država 3', /Odnos sa državom Država 3/],
  ['8 poteza, do poteza 12', /title="8 poteza, do poteza 12"/], ['8 poteza, bez roka, raskid uz najavu 2 poteza', /title="8 poteza, bez roka, raskid uz najavu 2 poteza"/],
  ['Samo vlasnik države šalje ponude.', /Ponude šalje samo vlasnik ove države\./], ['Prihvati', /Prihvati/], ['Pretraži države', /Pronađi državu/],
  ['Domaćin je Država 2: zadržava ime, vladu i igrača.', /Domaćin je Država 2: zadržava ime, vladu i igrača\./],
  ['Domaćin je Država 1: zadržava ime, vladu i igrača.', /Domaćin je Država 1: zadržava ime, vladu i igrača\./]
]);

for (const canAct of [true, false]) {
  test(`Komandni sto čuva svaku radnju, vezu i podatak postojećih Odnosa (${canAct ? 'vlasnik' : 'samo pregled'})`, () => {
    const classic = collect(false, canAct);
    const desk = collect(true, canAct);
    assert.ok(classic.actions.size > 8);
    const has = (entry) => desk.text.includes(entry) || Boolean(SAME_FACT.get(entry)?.test(desk.html));
    // Ambasada se u Komandnom stolu vodi u dosijeu, pa nema odlaska na stranicu domaćina.
    const isEmbassyLink = (entry) => /\/states\/\d+\?from=1$/.test(entry);
    assert.deepEqual([...classic.links].filter((entry) => !desk.links.has(entry) && !isEmbassyLink(entry)), []);
    assert.equal(/Učitavanje ambasade/.test(desk.html), canAct);
    assert.deepEqual([...classic.actions].filter((entry) => !desk.actions.has(entry) && !has(entry)), []);
    assert.deepEqual([...classic.texts].filter((entry) => !has(entry)), []);
    assert.ok(desk.pages.at(-1).includes('RASPUŠTANJE'));
    if (!canAct) assert.match(desk.html, /Samo pregled\./);
  });
}

test('red registra prvo kaže rat i šta čeka odgovor, a tuđa država ne čeka mene', () => {
  const row = { treaties: [{ kind: 'trade' }, { kind: 'trade' }], awaitingCount: 2, atWar: true, sentCount: 0 };
  assert.deepEqual(describeRelationStatus(row).map((part) => part.text), ['U ratu', 'Čeka tebe ×2']);
  assert.equal(describeRelationStatus(row, false)[1].text, 'Čeka odgovor ×2');
  assert.deepEqual(describeRelationStatus({ treaties: [] }), [{ tone: 'quiet', text: 'Bez sporazuma' }]);
});

test('posljedice odgovora prate pravila igre, a zaglavlja kolona pokrivaju svako sortiranje', () => {
  const pact = describeOfferOutcome({ kind: 'non_aggression', terms: { durationTurns: 16 } }, { change: -1.18, turnNumber: 210, treatyCount: 1 });
  assert.deepEqual(pact.accept.slice(0, 2), ['Pakt važi od poteza 210 do poteza 226.', 'Odnos se mijenja za −0,18 po potezu umjesto −1,18.']);
  assert.equal(pact.reject.length, 3);
  assert.equal(describeOfferOutcome({ kind: 'trade' }, {}).reject.length, 2);
  assert.match(describeOfferOutcome({ kind: 'ultimatum' }, {}).reject[0], /pada za 25/);
  assert.match(describeOfferOutcome({ kind: 'alliance_call' }, {}).reject[0], /pada za 40/);
  const sorts = RELATION_SORTS.map((entry) => entry.key);
  assert.deepEqual(sorts.filter((sort) => !['name', 'status', 'value', 'change'].some((column) => [nextColumnSort(column, 'x'), nextColumnSort(column, 'best')].includes(sort))), []);
  assert.deepEqual(resolveColumnSort('worst'), { key: 'value', direction: 'asc' });
});

test('GM gornja traka ima svako odredište punog lijevog menija', () => {
  const entries = buildDeskEntries('full');
  const keys = entries.flatMap((entry) => entry.items.map((item) => item.key));
  const rail = buildRailGroups('full').flatMap((group) => group.items.map((item) => item.key));
  assert.deepEqual([...keys].sort(), [...rail].sort());
  assert.equal(entries.length, 5);
});

test('okvir se vraća tek kad nijedan ekran ne traži Komandni sto', () => {
  const seen = [];
  const stop = shell.subscribeShellStyle(() => seen.push(shell.isDeskShell()));
  const leaveFirst = shell.publishDeskShell();
  const leaveSecond = shell.publishDeskShell();
  leaveFirst();
  assert.equal(shell.isDeskShell(), true);
  leaveSecond();
  stop();
  assert.deepEqual(seen, [true, true, true, false]);
});

test('stalna traka ima odredišta bez menija i čuva direktnu ponudu', () => {
  const offer = RECORD.offers.find((entry) => entry.status === 'pending' && entry.toStateId === 1);
  const html = renderInRouter(h(UiStyleProvider, { value: 'komanda' }, h(Workspace, {
    simulationId: '1', stateId: 1, record: RECORD, access: ACCESS, canAct: true, handlers: HANDLERS,
    desk: true, dissolution: 'RASPUŠTANJE'
  })), `/simulations/1/states/1?tab=relations&panel=talks&offer=${offer.id}&with=2&filter=war`);
  assert.match(html, /role="tablist" aria-label="Odnosi"/);
  assert.deepEqual([...html.matchAll(/role="tab"[^>]*>([^<]+)/g)].map((match) => match[1]), ['Države', 'Pregovori', 'Arhiva']);
  assert.match(html, /role="tab"[^>]*aria-selected="true"[^>]*>Pregovori/);
  assert.match(html, /Ako prihvatiš/);
  assert.doesNotMatch(html, /class="ks-more/);
});


test('članica ima vidljiv ulaz u Konfederaciju, a država bez članstva ga nema', () => {
  const state = (record) => renderInRouter(h(Workspace, {
    simulationId: '1', stateId: 1, record, access: ACCESS, canAct: true, handlers: HANDLERS, desk: true
  }), '/simulations/1/states/1?tab=relations');
  assert.match(state({ ...RECORD, confederationMembership: { confederationId: 4 } }), /<button[^>]*>Konfederacija: prava i članice/);
  assert.match(state({ ...RECORD, confederationMembers: { members: [{}, {}] } }), /<button[^>]*>Registar članica \(2\)/);
  assert.doesNotMatch(state(RECORD), /Konfederacija: prava|Registar članica/);
});
