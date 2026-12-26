import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const read = (path) => readFileSync(new URL(`../../../${path}`, import.meta.url), 'utf8');

test('ks-tokens definiše tokene trajanja kratkih prelaza (#902)', () => {
  const tokens = read('frontend/src/styles/ks-tokens.css');
  assert.match(tokens, /--ks-prelaz-dugme:\s*120ms;/);
  assert.match(tokens, /--ks-prelaz-kartica:\s*160ms;/);
  assert.match(tokens, /--ks-prelaz-panel:\s*200ms;/);
  assert.match(tokens, /--ks-prelaz-izlaz:\s*120ms;/);
});

test('ks-controls animira samo boju, ivicu, opacity i transform uz prefers-reduced-motion (#902)', () => {
  const controls = read('frontend/src/styles/ks-controls.css');
  const uiTokens = read('frontend/src/styles/ui-tokens.css');
  assert.match(uiTokens, /@keyframes ks-panel-enter/);
  assert.match(uiTokens, /translateY\(8px\)/);
  assert.match(controls, /--ks-prelaz-dugme/);
  assert.match(controls, /--ks-prelaz-kartica/);
  assert.match(controls, /--ks-prelaz-panel/);
  assert.match(uiTokens, /@media \(prefers-reduced-motion: reduce\)[\s\S]*animation:\s*none !important[\s\S]*transition:\s*none !important/);
});

test('vodič Komandni sto dokumentuje pravilo kratkih prelaza (#902)', () => {
  const guide = read('Docs/stil/komandni-sto.md');
  assert.match(guide, /Kratki prelazi \(REQ-SW-1400, #902\)/);
});
