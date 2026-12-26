import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { renderInRouter } from '../helpers/frontendRenderHarness.js';

const ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const read = (rel) => readFileSync(join(ROOT, rel), 'utf8');
const load = (rel) => loadFrontendModule(join(ROOT, 'frontend/src', rel));
const h = React.createElement;

const Shell = load('components/shell/GameShell.jsx').default;
const { MultiplayerProvider } = load('context/MultiplayerContext.jsx');
const { ConfirmProvider } = load('components/ui/ConfirmProvider.jsx');
const { TutorialProvider } = load('tutorial/TutorialContext.jsx');
const { declineTutorial } = load('tutorial/tutorialProgressUi.js');
const { markLobbyEntered, clearLobbyEntered } = load('utils/lobbyEntryUi.js');
const StateKnowledgeDeskBlock = load('components/education/StateKnowledgeDeskBlock.jsx').default;
const StatePeopleCitiesTable = load('components/state/StatePeopleCitiesTable.jsx').default;

const tokensOf = (css) => Object.fromEntries([...css.matchAll(/^\s*--([a-z0-9-]+):\s*([^;]+);/gm)].map((m) => [m[1], m[2]]));
const rgb = (hex) => hex.slice(1).match(/../g).map((part) => Number.parseInt(part, 16));
const luminance = (hex) => {
  const [r, g, b] = rgb(hex).map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4));
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
};
const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

async function openPause(t, { id, mode }) {
  const originalFetch = globalThis.fetch;
  const root = `/simulations/${id}`;
  const seats = mode === 'single_player' ? [{ id: 1, name: 'Ana' }] : [{ id: 1, name: 'Ana' }, { id: 2, name: 'Marko' }];
  const states = [{ id: 3, playerId: 1, name: 'Republika Alfa', budget: 1000 }];
  globalThis.fetch = async (url) => {
    const path = new URL(url).pathname.slice(4);
    const data = path === root ? { id, mode, players: seats, states, armies: [], name: 'Test', turnNumber: 1 }
      : path.endsWith('/status') ? { players: seats, proposals: [], turnNumber: 1 }
        : path.endsWith('/finances') ? null
          : { pending: [], turnNumber: 1 };
    return new Response(JSON.stringify({ data }));
  };
  declineTutorial(id);
  if (mode === 'multiplayer') markLobbyEntered(id, 1);
  localStorage.setItem(`armiskop.multiplayer.seat.${id}`, '1');
  const view = await mount(
    h(ConfirmProvider, null, h(MultiplayerProvider, { simulationId: id },
      h(TutorialProvider, { simulationId: id }, h(Shell, { simulationId: id }, h('p', null, 'Sadržaj'))))),
    { path: root }
  );
  t.after(async () => {
    await view.unmount();
    clearLobbyEntered(id, 1);
    globalThis.fetch = originalFetch;
    localStorage.removeItem(`armiskop.multiplayer.seat.${id}`);
    localStorage.removeItem(`armiskop:tutorial:v1:${id}`);
  });
  await click(view.container.querySelector('.gs-pause-button'));
  return view.container.querySelector('.gs-pause-panel').textContent;
}

test('Pauza: mrežna napomena se prikazuje samo u mrežnoj igri, ne u samostalnoj', async (t) => {
  const singleText = await openPause(t, { id: 8761, mode: 'single_player' });
  assert.doesNotMatch(singleText, /Mrežna partija ostaje aktivna/);
  const multiText = await openPause(t, { id: 8762, mode: 'multiplayer' });
  assert.match(multiText, /Mrežna partija ostaje aktivna/);
});

test('Završi potez: onemogućeno glavno dugme ima čitljiv kontrast (>= 4,5:1) u obje palete i bez tranzicije boje', () => {
  const controlsCss = read('frontend/src/styles/ks-controls.css');
  assert.match(controlsCss, /\.ui-button\.variant-primary:is\(:disabled, \[aria-disabled='true'\]\):not\(\[aria-busy='true'\]\)/);
  assert.match(controlsCss, /background:\s*var\(--ks-udubljeno\)/);
  assert.match(controlsCss, /transition:\s*none/);
  assert.match(controlsCss, /:disabled::before\s*\{\s*content:\s*none;\s*\}/);

  const [baseCss, pinkCss] = read('frontend/src/styles/ks-tokens.css').split(":root[data-theme='pink']");
  const base = tokensOf(baseCss);
  const themes = { Standardna: base, Roza: { ...base, ...tokensOf(pinkCss) } };
  for (const [name, tokens] of Object.entries(themes)) {
    const disabledRatio = contrast(tokens['ks-tih'], tokens['ks-udubljeno']);
    const busyRatio = contrast(tokens['ks-na-akciji'], tokens['ks-akcija']);
    assert.ok(disabledRatio >= 4.5, `${name}: disabled kontrast je ${disabledRatio.toFixed(2)}`);
    assert.ok(busyRatio >= 4.5, `${name}: busy kontrast je ${busyRatio.toFixed(2)}`);
  }
});

test('Narod: skala Indeks znanja ne odsijeca pokazivač i tabela gradova ne stavlja flex na td', () => {
  const html = renderInRouter(h(StateKnowledgeDeskBlock, {
    knowledge: {
      index: 300, ratio: 4, worldAverage: 75, rank: 1, rankedCount: 4,
      universityCount: 2, universityLevels: 10, engineerCount: 5, engineerLevels: 20
    }
  }));
  assert.match(html, /class="ks-people-ktrack-wrap"/);
  assert.match(html, /class="ks-people-kpin"[^>]*clamp\(5px, 100%, calc\(100% - 5px\)\)/);
  assert.doesNotMatch(html, /<circle class="ks-people-kpin"/);

  const peopleCss = read('frontend/src/styles/ks-people.css');
  assert.match(peopleCss, /\.ks-people-kticks\s*\{[^}]*flex-wrap:\s*wrap/);

  const tableHtml = renderInRouter(h(StatePeopleCitiesTable, {
    simulationId: 1,
    cities: [{ id: 10, stateId: 3, name: 'Novi Sad', population: 250000, unemploymentPercent: 12.5, universityCount: 1, universityLevelTotal: 3 }],
    cityHref: (simId, cityId) => `/simulations/${simId}/cities/${cityId}`,
    canOpenCity: () => true,
    onSelectUniversityCity() {}
  }));
  assert.match(tableHtml, /<td><div class="ks-people-city-cell">/);
  assert.doesNotMatch(tableHtml, /<td class="ks-people-city-cell">/);
});

test('Bitka: tfoot tabele .ui-table ima isto vodoravno popunjavanje (7px) kao thead i tbody', () => {
  const css = read('frontend/src/styles/ks-registry.css');
  assert.match(css, /\.ui-table thead th\s*\{[^}]*padding:\s*6px 7px/);
  assert.match(css, /\.ui-table tbody :is\(td, th\)\s*\{[^}]*padding:\s*3px 7px/);
  assert.match(css, /\.ui-table tfoot :is\(td, th\)\s*\{[^}]*padding:\s*4px 7px/);
});

test('površina: u frontend/src i backend/src korisnički tekstovi koriste km² umjesto km^2 i km2', () => {
  const walk = (dir, out = []) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (['node_modules', 'dist', 'data', 'presets', 'maps'].includes(entry.name)) continue;
      const full = join(dir, entry.name);
      if (entry.isDirectory()) walk(full, out);
      else if (/\.(jsx?|css)$/.test(entry.name)) out.push(full);
    }
    return out;
  };
  const offenders = [];
  const textHit = /km\^2|suffix="km2"|(?<![A-Za-z0-9_])\(km2\)|(?:\d|\}|po|Neto|broj|status|Unesi|predaje|promjene)\s+km2(?![A-Za-z0-9_])|\skm2(?:\s+(?:menja|se|teritorije|drzave|države|okupirane|ili|i\s)|['"])/;
  for (const dir of ['frontend/src', 'backend/src']) {
    for (const file of walk(join(ROOT, dir))) {
      const lines = readFileSync(file, 'utf8').split('\n');
      lines.forEach((line, idx) => {
        const trimmed = line.trim();
        if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*')) return;
        if (trimmed.startsWith('function ') || trimmed.startsWith('const formatKm2')) return;
        if (textHit.test(line)) {
          offenders.push(`${file.slice(ROOT.length)}:${idx + 1}: ${trimmed}`);
        }
      });
    }
  }
  assert.deepEqual(offenders, []);
});

test('font: kontrole formi i dugmad nasljeđuju Source Sans 3 umjesto podrazumijevanog Ariala', () => {
  const baseCss = read('frontend/src/styles/base.css');
  assert.match(baseCss, /body\s*\{[^}]*font-family:\s*var\(--ui-font-body\)/);
  assert.match(baseCss, /button,\s*input,\s*optgroup,\s*select,\s*textarea\s*\{\s*font-family:\s*inherit;\s*\}/);
  const tokensCss = read('frontend/src/styles/ui-tokens.css');
  assert.match(tokensCss, /--ui-font-body:\s*'Source Sans 3'/);
});
