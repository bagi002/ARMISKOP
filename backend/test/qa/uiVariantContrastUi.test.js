import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// REQ-SW-951, REQ-SW-1472: kontrast uloga na stvarnim površinama Komandnog stola u obje teme (Standardna, Roza).
const styles = (file) => readFileSync(new URL(`../../../frontend/src/styles/${file}`, import.meta.url), 'utf8');
const tokensOf = (css) => Object.fromEntries([...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/^\s*--([a-z0-9-]+):\s*([^;]+);/gm)].map((match) => [match[1], match[2]]));
const common = tokensOf(styles('ui-tokens.css'));
const [baseCss, pinkCss] = styles('ks-tokens.css').split(":root[data-theme='pink'] {");
const standard = { ...common, ...tokensOf(baseCss) };
const MODES = { Standardna: standard, Roza: { ...standard, ...tokensOf(pinkCss) } };
const SURFACES = ['ui-bg', 'ui-bg-raised', 'ui-panel', 'ui-surface', 'ui-surface-raised', 'ui-surface-selected'];

function color(tokens, name) {
  const value = tokens[name];
  const alias = value?.match(/^var\(--([a-z0-9-]+)\)$/);
  if (alias) return color(tokens, alias[1]);
  const mix = value.match(/^color-mix\(in srgb, var\(--([a-z0-9-]+)\) (\d+)%, transparent\)$/);
  if (mix) return [...color(tokens, mix[1]), Number(mix[2]) / 100];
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
      // Izabrani red nosi samo običan tekst; status na njemu ima svoju pločicu (REQ-SW-1284).
      assert.equal(background.length, 3, `${mode}: ${surface} mora biti puna boja`);
      const statuses = surface === 'ui-surface-selected' ? [] : ['ui-status-warn', 'ui-status-bad', 'ui-status-info'];
      for (const text of ['ui-ink', 'ui-ink-soft', 'ui-dim', 'ui-muted', 'ui-gold', 'ui-status-good', ...statuses]) {
        assertContrast(mode, `${text} na ${surface}`, color(tokens, text), background, 4.5);
      }
      for (const edge of ['ui-focus', 'ui-selection', ...(statuses.length ? ['ui-control-line'] : [])]) {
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
    for (const fill of ['ui-moss', 'ui-red-deep', 'ui-blue-deep']) {
      assertContrast(mode, `bijeli tekst na ${fill}`, color(tokens, 'ui-white'), color(tokens, fill), 4.5);
    }
    for (const ink of ['paper-ink', 'paper-muted', 'paper-accent', 'paper-good', 'paper-info']) {
      assertContrast(mode, `${ink} na papiru hronike`, color(tokens, ink), color(tokens, 'paper-bg'), 4.5);
    }
    assert.deepEqual(tokens['ui-bg-rgb'].split(' ').map(Number), color(tokens, 'ui-bg'), `${mode}: ui-bg-rgb prati ui-bg`);
  });
}

test('primarna radnja, izbor i fokus koriste svoje uloge u baznim komponentama', () => {
  const kit = styles('ui-kit.css');
  assert.match(kit, /\.ui-button\.variant-primary \{[^}]*background: var\(--ui-primary\); color: var\(--ui-on-primary\)/);
  assert.match(kit, /\.ui-button:focus-visible \{ outline: 2px solid var\(--ui-focus\)/);
  assert.match(kit, /\.ui-button\.variant-primary:focus-visible \{ outline-color: var\(--ui-focus-on-primary\)/);
  assert.match(styles('ui-kit-data.css'), /tr\.is-selected \{ background: var\(--ui-selection-soft\); box-shadow: inset 3px 0 0 var\(--ui-selection\)/);
  assert.match(styles('base.css'), /:where\([^)]*button[^{]*:focus-visible \{\s*outline: 2px solid var\(--ui-focus\)/);
});
