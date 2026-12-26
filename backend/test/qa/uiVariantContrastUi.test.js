import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { applyUiVariant, resolveUiVariant, setUiVariant } from '../../../frontend/src/utils/uiVariant.js';

// REQ-SW-951: kontrast uloga na stvarnim povrsinama u obje varijante (Atlas, Stab) i obje teme (Standardna, Roza).
const styles = (file) => readFileSync(new URL(`../../../frontend/src/styles/${file}`, import.meta.url), 'utf8');
const tokensOf = (css) => Object.fromEntries([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/^\s*--([a-z0-9-]+):\s*([^;]+);/gm)].map((match) => [match[1], match[2]]));
const atlas = tokensOf(styles('ui-tokens.css'));
const stab = tokensOf(styles('ui-variant-stab.css'));
const [pinkCss, pinkStabCss] = styles('ui-theme-pink.css').split(":root[data-theme='pink'][data-ui-variant='stab']");
const pink = tokensOf(pinkCss);
const pinkStab = tokensOf(pinkStabCss);
const MODES = {
  'Atlas / Standardna': atlas,
  'Štab / Standardna': { ...atlas, ...stab },
  'Atlas / Roza': { ...atlas, ...pink },
  'Štab / Roza': { ...atlas, ...stab, ...pink, ...pinkStab }
};
const SURFACES = ['ui-bg', 'ui-bg-raised', 'ui-panel', 'ui-surface', 'ui-surface-raised', 'ui-surface-selected'];

function color(tokens, name) {
  const value = tokens[name];
  const alias = value?.match(/^var\(--([a-z0-9-]+)\)$/);
  if (alias) return color(tokens, alias[1]);
  if (value?.startsWith('#')) return value.slice(1).match(/../g).map((hex) => Number.parseInt(hex, 16));
  return value.match(/[\d.]+/g).map(Number);
}

const over = ([red, green, blue, alpha = 1], base) => [red, green, blue].map((channel, index) => channel * alpha + base[index] * (1 - alpha));

function luminance(rgb) {
  const [red, green, blue] = rgb.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrast(first, second) {
  const values = [luminance(first), luminance(second)];
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
}

function assertContrast(mode, label, foreground, background, minimum) {
  const value = contrast(foreground, background);
  assert.ok(value >= minimum, `${mode}: ${label} ${value.toFixed(2)} < ${minimum}`);
}

for (const [mode, tokens] of Object.entries(MODES)) {
  test(`kontrast teksta, radnje, fokusa i statusa: ${mode}`, () => {
    for (const surface of SURFACES) {
      const background = color(tokens, surface);
      assert.equal(background.length, 3, `${mode}: ${surface} mora biti puna boja`);
      for (const text of ['ui-ink', 'ui-ink-soft', 'ui-dim', 'ui-muted', 'ui-gold', 'ui-status-good', 'ui-status-warn', 'ui-status-bad', 'ui-status-info']) {
        assertContrast(mode, `${text} na ${surface}`, color(tokens, text), background, 4.5);
      }
      for (const edge of ['ui-focus', 'ui-control-line', 'ui-selection']) {
        assertContrast(mode, `${edge} na ${surface}`, color(tokens, edge), background, 3);
      }
    }
    const panel = color(tokens, 'ui-surface');
    for (const [status, soft] of [['good', 'green'], ['bad', 'red'], ['info', 'blue']]) {
      assertContrast(mode, `status ${status} na svojoj podlozi`, color(tokens, `ui-status-${status}`), over(color(tokens, `ui-${soft}-soft`), panel), 4.5);
    }
    for (const fill of ['ui-primary', 'ui-primary-hover']) {
      assertContrast(mode, `tekst na ${fill}`, color(tokens, 'ui-on-primary'), color(tokens, fill), 4.5);
      assertContrast(mode, `fokus na ${fill}`, color(tokens, 'ui-focus-on-primary'), color(tokens, fill), 3);
    }
    for (const text of ['ui-ink', 'ui-dim']) {
      const grid = tokens['ui-map-grid'] === 'transparent' ? panel : over(color(tokens, 'ui-map-grid'), panel);
      assertContrast(mode, `${text} preko mreže glavnog panela`, color(tokens, text), grid, 4.5);
    }
    assertContrast(mode, 'tekst izabranog reda', color(tokens, 'ui-ink'), over(color(tokens, 'ui-selection-soft'), panel), 4.5);
    for (const fill of ['ui-green-deep', 'ui-moss', 'ui-red-deep', 'ui-blue-deep']) {
      assertContrast(mode, `bijeli tekst na ${fill}`, color(tokens, 'ui-white'), color(tokens, fill), 4.5);
    }
    for (const ink of ['paper-ink', 'paper-muted', 'paper-accent', 'paper-good', 'paper-info']) {
      assertContrast(mode, `${ink} na papiru hronike`, color(tokens, ink), color(tokens, 'paper-bg'), 4.5);
    }
    assert.deepEqual(tokens['ui-bg-rgb'].split(' ').map(Number), color(tokens, 'ui-bg'), `${mode}: ui-bg-rgb prati ui-bg`);
  });
}

test('Štab i Roza mijenjaju samo postojeće tokene, a Roza pokriva svaku boju Štaba', () => {
  for (const name of [...Object.keys(stab), ...Object.keys(pink), ...Object.keys(pinkStab)]) assert.ok(name in atlas, name);
  const colors = Object.keys(stab).filter((name) => !/^ui-(font|title|chamfer)/.test(name));
  assert.deepEqual(colors.filter((name) => !(name in pinkStab)), []);
});

test('ruta bira varijantu: vojske, ratovi, bitke i vojni market su Štab, ostalo Atlas', () => {
  for (const path of ['armies', 'armies/4', 'wars', 'wars/2', 'wars/2/battles/9', 'market', 'market/']) {
    assert.equal(resolveUiVariant(`/simulations/7/${path}`), 'stab', path);
  }
  for (const path of ['/', '/simulations', '/simulations/new', '/maps', '/maps/3/edit', '/simulations/7', '/simulations/7/map',
    '/simulations/7/states/2', '/simulations/7/cities/5', '/simulations/7/diplomacy', '/simulations/7/un', '/simulations/7/statistics',
    '/simulations/7/chronicle', '/simulations/7/companies/3', '/simulations/7/marketing', undefined]) {
    assert.equal(resolveUiVariant(path), 'atlas', String(path));
  }
});

test('varijanta se upisuje na korijen stranice, pa je dijele i portali', () => {
  const root = { dataset: { theme: 'pink' } };
  assert.equal(applyUiVariant('/simulations/7/wars', root), 'stab');
  assert.deepEqual(root.dataset, { theme: 'pink', uiVariant: 'stab' });
  assert.equal(applyUiVariant('/simulations/7', root), 'atlas');
  assert.equal(setUiVariant('nepoznata', root), 'atlas');
  const app = readFileSync(new URL('../../../frontend/src/App.jsx', import.meta.url), 'utf8');
  assert.match(app, /applyUiVariant\(pathname\)/);
});

test('primarna radnja, izbor i fokus koriste svoje uloge u baznim komponentama', () => {
  const kit = styles('ui-kit.css');
  assert.match(kit, /\.ui-button\.variant-primary \{[^}]*background: var\(--ui-primary\); color: var\(--ui-on-primary\)/);
  assert.match(kit, /\.ui-button:focus-visible \{ outline: 2px solid var\(--ui-focus\)/);
  assert.match(kit, /\.ui-button\.variant-primary:focus-visible \{ outline-color: var\(--ui-focus-on-primary\)/);
  assert.match(styles('ui-kit-data.css'), /tr\.is-selected \{ background: var\(--ui-selection-soft\); box-shadow: inset 3px 0 0 var\(--ui-selection\)/);
  assert.match(styles('base.css'), /:where\([^)]*button[^{]*:focus-visible \{\s*outline: 2px solid var\(--ui-focus\)/);
});
