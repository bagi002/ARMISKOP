import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { React, loadFrontendModule, renderInRouter } from '../helpers/frontendRenderHarness.js';
import { fileURLToPath } from 'node:url';

const WarCommandHead = loadFrontendModule(
  fileURLToPath(new URL('../../../frontend/src/components/war/WarCommandHead.jsx', import.meta.url))
).default;

const facts = [
  { key: 'start', label: 'Početak', value: 'Jul 1945.' },
  { key: 'duration', label: 'Trajanje', value: '6 god. 2 mj.' },
  { key: 'leader', label: 'Vodi', value: 'Republika Srpska' },
  { key: 'battles', label: 'Bitke', value: '1 u toku', hint: '8 završenih' },
  { key: 'loss-a', label: 'Gubici · Strana A', value: '12 kom.' },
  { key: 'loss-b', label: 'Gubici · Strana B', value: '9 kom.' },
  { key: 'territory', label: 'Teritorija: Strana A', value: '0 km²' }
];

test('traka činjenica u Komandnom stolu izostavlja duple gubitke i ne siječe vrijednosti (#875)', () => {
  const html = renderInRouter(React.createElement(WarCommandHead, {
    crumbs: [{ key: 'wars', label: 'Ratovi' }],
    title: 'Granični rat',
    sides: [{ name: 'Republika Srpska' }, { name: 'Susjedna država' }],
    facts,
    tabs: React.createElement('nav', { 'aria-label': 'Odjeljci rata' }, 'Pregled')
  }), '/simulations/1/wars/1');
  assert.match(html, /ks-war-facts-bar/);
  assert.match(html, /Jul 1945\./);
  assert.match(html, /6 god\. 2 mj\./);
  assert.match(html, /Republika Srpska/);
  assert.match(html, /8 završenih/);
  assert.doesNotMatch(html, /Gubici · Strana A/);
  assert.doesNotMatch(html, /Gubici · Strana B/);

  const css = readFileSync(new URL('../../../frontend/src/styles/ks-wars.css', import.meta.url), 'utf8');
  assert.match(css, /\.ks-war-facts-bar \.ks-bar-facts dd \{[^}]*overflow: visible/);
});
