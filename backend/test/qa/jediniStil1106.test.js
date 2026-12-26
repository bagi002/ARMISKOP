import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { React, assertSameNode, findButton, loadFrontendModule, mount } from '../helpers/frontendDomHarness.js';

// REQ-SW-1471, REQ-SW-1472 (Issue #1106, #1107): Komandni sto je jedini izgled igre, bez izbora i bez starog prikaza u kodu.
const SRC = fileURLToPath(new URL('../../../frontend/src/', import.meta.url));
const load = (path) => loadFrontendModule(join(SRC, path));
const h = React.createElement;
const files = (dir) => readdirSync(dir).flatMap((name) => {
  const path = join(dir, name);
  return statSync(path).isDirectory() ? files(path) : /\.(css|jsx?)$/.test(name) ? [path] : [];
});
const code = (path) => readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');

test('stranica nosi stil Komandnog stola prije prvog prikaza, a boje su na korijenu', () => {
  assert.match(readFileSync(join(SRC, '../index.html'), 'utf8'), /<body data-ui-style="komanda">/);
  const tokens = code(join(SRC, 'styles/ks-tokens.css'));
  assert.deepEqual([...tokens.matchAll(/^([^\s{}][^{}]*) \{/gm)].map((match) => match[1]), [':root', ":root[data-theme='pink']"]);
});

test('kod nema prekidač prikaza, varijante Atlas i Štab ni granu starog izgleda', () => {
  for (const path of ['utils/uiModules.js', 'utils/uiVariant.js', 'hooks/useUiModule.js', 'context/UiStyleContext.jsx', 'styles/ui-variant-stab.css']) {
    assert.equal(existsSync(join(SRC, path)), false, path);
  }
  const old = /data-ui-variant|uiVariant|useUiModule|getModuleView|setModuleView|useUiStyle|useShellStyle|armiskop\.uiModules|\bdesk\s*=\s*(false|true)\b|\b(Atlas|Štab)\b/;
  assert.deepEqual(files(SRC).filter((path) => old.test(code(path))).map((path) => path.slice(SRC.length)), []);
});

test('nijedan token boje interfejsa nije ostao izvan ks-tokens.css', () => {
  const names = (file) => [...code(join(SRC, `styles/${file}`)).split(":root[data-theme='pink']")[0].matchAll(/^\s*(--[a-z0-9-]+):/gm)].map((match) => match[1]);
  const base = new Set(names('ks-tokens.css'));
  assert.deepEqual(names('ui-tokens.css').filter((name) => base.has(name)), [], 'ista boja nema dvije vrijednosti');
});

test('ranije zapamćen stari prikaz ne mijenja okvir, a pregled komponenti ne nudi izbor', async (t) => {
  localStorage.setItem('armiskop.uiModules', JSON.stringify({ headquarters: 'postojeci', relations: 'postojeci' }));
  const Page = load('pages/UiKitPage.jsx').default;
  const { ConfirmProvider, ToastProvider } = load('components/ui/index.js');
  const view = await mount(h(ToastProvider, null, h(ConfirmProvider, null, h(Page))), { path: '/dev/ui' });
  t.after(async () => { await view.unmount(); localStorage.removeItem('armiskop.uiModules'); });
  assert.doesNotMatch(view.container.textContent, /Atlas|Štab|Postojeći prikaz/);
  assertSameNode(findButton(view.container, 'Vrati postojeći prikaz') ?? null, null);
  const { StyleScope } = load('components/komanda/index.js');
  const scope = await mount(h(StyleScope, null, 'x'));
  assert.equal(scope.container.querySelector('.ks-screen').getAttribute('data-ui-style'), 'komanda');
  await scope.unmount();
});
