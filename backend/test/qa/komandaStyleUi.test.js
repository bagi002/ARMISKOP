import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, click, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';
import { renderInRouter } from '../helpers/frontendRenderHarness.js';
import { nextRegistryIndex } from '../../../frontend/src/utils/registryKeysUi.js';

// REQ-SW-1284: Komandni sto važi samo unutar modula, ima obje teme, čitljive boje i zajednička stanja.
const SRC = new URL('../../../frontend/src/', import.meta.url);
const styles = (name) => readFileSync(new URL(`styles/${name}`, SRC), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
const load = (path) => loadFrontendModule(fileURLToPath(new URL(path, SRC)));
const h = React.createElement;
const ks = load('components/komanda/index.js');
const ui = load('components/ui/index.js');

const tokensOf = (css) => Object.fromEntries([...css.matchAll(/^\s*--([a-z0-9-]+):\s*([^;]+);/gm)].map((match) => [match[1], match[2]]));
const [baseCss, pinkCss] = styles('ks-tokens.css').split(":root[data-theme='pink']");
const base = tokensOf(baseCss);
const THEMES = { Standardna: base, Roza: { ...base, ...tokensOf(pinkCss) } };

const rgb = (hex) => hex.slice(1).match(/../g).map((part) => Number.parseInt(part, 16));
function luminance(color) {
  const [r, g, b] = rgb(color).map((value) => (value / 255 <= 0.04045 ? value / 255 / 12.92 : ((value / 255 + 0.055) / 1.055) ** 2.4));
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
function contrast(first, second) {
  const [light, dark] = [luminance(first), luminance(second)].sort((a, b) => b - a);
  return (light + 0.05) / (dark + 0.05);
}

for (const [theme, tokens] of Object.entries(THEMES)) {
  test(`kontrast Komandnog stola: ${theme}`, () => {
    const atLeast = (minimum, text, surface) => {
      const value = contrast(tokens[`ks-${text}`], tokens[`ks-${surface}`]);
      assert.ok(value >= minimum, `${theme}: ${text} na ${surface} je ${value.toFixed(2)}, treba ${minimum}`);
    };
    for (const surface of ['dno', 'dno-svjetlo', 'udubljeno', 'okvir', 'plocha', 'plocha-vrh']) {
      for (const text of ['tekst', 'tih', 'los', 'paznja', 'dobar']) atLeast(4.5, text, surface);
      for (const edge of ['ivica', 'fokus', 'akcija']) atLeast(3, edge, surface);
    }
    for (const text of ['tekst', 'tih', 'paznja', 'dobar']) atLeast(4.5, text, 'uzdignuto');
    for (const fill of ['akcija', 'akcija-jaca', 'akcija-dno']) atLeast(4.5, 'na-akciji', fill);
    assert.deepEqual(tokens['ui-bg-rgb'].split(' ').map(Number), rgb(tokens['ks-udubljeno']));
  });
}

test('modul preuzima svaku boju igre, pa stara paleta ne ulazi u njega', () => {
  const colors = [...styles('ui-tokens.css').matchAll(/^\s*--(ui-[a-z0-9-]+):\s*(?:#|rgba|var\(--ui-|transparent|\d+ \d+ \d+)/gm)].map((match) => match[1]);
  const shared = new Set(['ui-black', 'ui-white', 'ui-font-mono', 'ui-violet', 'ui-purple', 'ui-magenta']);
  assert.ok(colors.length > 40);
  assert.deepEqual(colors.filter((name) => !shared.has(name) && !(name in base)), []);
});

test('svako pravilo stila je ograničeno na modul', () => {
  const files = readdirSync(new URL('styles/', SRC)).filter((name) => name.startsWith('ks-'));
  assert.ok(files.includes('ks-headquarters.css'));
  const scoped = /\[data-ui-style='komanda'\]|\.ks-|\.rel-desk-|\.ui-showcase-komanda|\.gs-root\.is-desk/;
  for (const file of files) {
    const selectors = [...styles(file).matchAll(/([^{};]+)\{/g)].map((match) => match[1].trim()).filter((text) => text && !text.startsWith('@'));
    const loose = selectors.filter((text) => !scoped.test(text));
    // Unutar @container ks-screen nadređeni okvir je uvijek modul.
    const inContainer = [...styles(file).matchAll(/@container ks-screen[^{]*\{([\s\S]*?)\n\}/g)].map((match) => match[1]).join();
    assert.deepEqual(loose.filter((text) => !inContainer.includes(text)), [], file);
  }
});

test('dijalog i potvrda iz modula nose njegov stil, a izvan modula ostaju kakvi jesu', async () => {
  function Ask() {
    const confirm = ui.useConfirm();
    return h('button', { type: 'button', onClick: () => { confirm('Sigurno?'); } }, 'Pitaj');
  }
  const open = async (active) => {
    const view = await mount(h(ui.ConfirmProvider, null, h(ks.StyleScope, { active }, h(Ask), h(ui.GameModal, { isOpen: true, title: 'Ponuda' }, 'x'))));
    await click(findButton(view.container, 'Pitaj'));
    const found = globalThis.document.body.querySelectorAll('.ui-modal-backdrop').map((node) => node.getAttribute('data-ui-style'));
    const root = view.container.querySelectorAll('div')[0].getAttribute('data-ui-style');
    await view.unmount();
    return { found, root };
  };
  assert.deepEqual(await open(true), { found: ['komanda', 'komanda'], root: 'komanda' });
  const outside = await open(false);
  assert.equal(outside.found.length, 2);
  assert.ok([...outside.found, outside.root].every((value) => value === null || value === undefined));
});

test('registar: strelice ostaju u granicama, a Tab ulazi samo na izabrani red', async () => {
  assert.deepEqual([['ArrowDown', 0], ['ArrowDown', 2], ['ArrowUp', 0], ['Home', 2], ['End', 0], ['a', 1]].map(([key, at]) => nextRegistryIndex(key, at, 3)), [1, 2, 0, 0, 2, null]);
  assert.equal(nextRegistryIndex('End', 0, 0), null);
  const rows = [{ id: 1, name: 'A' }, { id: 2, name: 'B' }];
  const props = { title: 'Države', columns: [{ key: 'name', label: 'Ime' }], rows, selectedKey: 2, onSelect() {} };
  const html = renderInRouter(h(ks.Registry, props));
  assert.match(html, /data-row-key="1"[^>]*tabindex="-1"/);
  assert.match(html, /data-row-key="2" tabindex="0"[^>]*aria-current="true"/);
  assert.match(renderInRouter(h(ks.Registry, { ...props, hasData: false, isLoading: true })), /role="status"/);
  assert.match(renderInRouter(h(ks.Registry, { ...props, hasData: false, error: 'Nema veze', onRetry() {} })), /role="alert".*Pokušaj ponovo/);
  assert.match(renderInRouter(h(ks.Registry, { ...props, isEmpty: true, empty: { title: 'Nema država' } })), /Nema država/);
  assert.match(renderInRouter(h(ks.Registry, { ...props, rows: [], onReset() {} })), /role="status".*Prikaži sve/);
});

test('obrazac: samo čitanje kaže razlog i ne nudi slanje, a greška ostaje uz radnju', () => {
  const props = { submitLabel: 'Pošalji', onSubmit() {}, onCancel() {} };
  const readOnly = renderInRouter(h(ks.WorkForm, { ...props, readOnly: 'Nisi vlasnik.' }, h('input')));
  assert.match(readOnly, /Samo pregled\..*Nisi vlasnik\..*<fieldset disabled=""/);
  assert.doesNotMatch(readOnly, /Pošalji/);
  assert.match(renderInRouter(h(ks.WorkForm, { ...props, submitError: 'Prekratko' }, h('input'))), /role="alert">! Prekratko.*type="submit"[^>]*disabled=""/);
  const failed = renderInRouter(h(ks.WorkForm, { ...props, error: 'Nema veze' }, h('input')));
  assert.match(failed, /role="alert">! Nema veze/);
  assert.doesNotMatch(failed, /disabled=""/);
});
