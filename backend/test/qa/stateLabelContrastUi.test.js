import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const styles = (file) => readFileSync(new URL(`../../../frontend/src/styles/${file}`, import.meta.url), 'utf8');
const [standard, pink] = styles('ks-tokens.css').split(":root[data-theme='pink'] {");

function readColor(token, overrides = '') {
  const property = new RegExp(`--${token}: ([^;]+);`);
  const literal = (overrides.match(property) ?? standard.match(property))[1];
  const alias = literal.match(/^var\(--([a-z0-9-]+)\)$/);
  if (alias) return readColor(alias[1], overrides);
  const mix = literal.match(/^color-mix\(in srgb, var\(--([a-z0-9-]+)\) (\d+)%, transparent\)$/);
  if (mix) return [...readColor(mix[1], overrides), Number(mix[2]) / 100];
  if (literal.startsWith('#')) return literal.slice(1).match(/../g).map((hex) => Number.parseInt(hex, 16));
  return literal.match(/[\d.]+/g).map(Number);
}

function composite([red, green, blue, alpha = 1], background) {
  return [red, green, blue].map((channel, index) => channel * alpha + background[index] * (1 - alpha));
}

function luminance(color) {
  const [red, green, blue] = color.map((value) => {
    const channel = value / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return red * 0.2126 + green * 0.7152 + blue * 0.0722;
}

function contrast(first, second) {
  const values = [luminance(first), luminance(second)];
  return (Math.max(...values) + 0.05) / (Math.min(...values) + 0.05);
}

test('sekundarne oznake države i fokus imaju kontrast u Standardnoj i Roza temi', () => {
  const rail = styles('state-shell.css');
  const overview = styles('state-overview.css');
  const sections = styles('state-sections.css');

  assert.match(rail, /\.sc-nav-badge\s*\{[^}]*color: var\(--ui-dim\)/);
  assert.match(rail, /\.sc-nav-hint\s*\{[^}]*color: var\(--ui-dim\)/);
  assert.match(overview, /\.so-equation \.is-result small\s*\{[^}]*color: var\(--ui-ink-soft\)/);
  assert.match(sections, /\.state-army-readiness\s*\{[^}]*color: var\(--ui-dim\)/);
  // Stavke navigacije sekcija su ui-tab (REQ-SW-956) i nose zajednički prsten fokusa iz ui-kit-data.css.
  assert.match(styles('ui-kit-data.css'), /\.ui-tab:focus-visible[^{]*\{[^}]*outline: 2px solid var\(--ui-focus\)/);
  assert.doesNotMatch(rail, /outline:\s*(none|0)/);

  for (const [theme, overrides] of [['Standardna', ''], ['Roza', pink]]) {
    const background = readColor('ui-bg', overrides);
    const panel = composite(readColor('ui-surface', overrides), background);
    const raised = composite(readColor('ui-surface-raised', overrides), background);
    const highlight = composite(readColor('ui-gold-soft', overrides), raised);
    assert.ok(contrast(readColor('ui-dim', overrides), panel) >= 4.5, `${theme}: oznake navigacije`);
    assert.ok(contrast(readColor('ui-dim', overrides), raised) >= 4.5, `${theme}: oznake na podignutom panelu`);
    assert.ok(contrast(readColor('ui-ink-soft', overrides), highlight) >= 4.5, `${theme}: oznaka obračuna`);
    assert.ok(contrast(readColor('ui-focus', overrides), raised) >= 3, `${theme}: indikator fokusa`);
  }
});
