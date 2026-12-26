import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

// REQ-SW-1189 (Issue #562): HUD pri uvećanju pregledača ne sakriva podatke i ne pokriva element u fokusu.
const css = (name) => readFileSync(new URL(`../../../frontend/src/styles/${name}`, import.meta.url), 'utf8');

// Pravila iz svih max-width blokova koji važe na datoj širini.
function rulesAt(source, width) {
  const blocks = [...source.matchAll(/@media \(max-width: (\d+)px\) \{([\s\S]*?)\n\}/g)];
  return blocks.filter(([, limit]) => width <= Number(limit)).map(([, , body]) => body).join('\n');
}

test('država, potez, datum i budžet ostaju u HUD-u na 125, 150 i 200 %', () => {
  const hud = css('game-shell-hud.css');
  for (const width of [1366, 1093, 911, 683, 1536, 1280, 960]) {
    const hidden = [...rulesAt(hud, width).matchAll(/([^{}]+)\{[^}]*(?:display: none|visibility: hidden)/g)].map((match) => match[1]);
    for (const selector of hidden) {
      assert.doesNotMatch(selector, /\.gs-hud-(state|stats?|title|actions)\s*(,|$)/, `${width} px sakriva ${selector.trim()}`);
    }
  }
  for (const width of [1093, 911, 683]) {
    assert.match(rulesAt(hud, width), /flex-wrap: wrap/, `${width} px nema drugi red`);
    assert.match(rulesAt(hud, width), /\.gs-hud \{[^}]*min-height: \d+px/, `${width} px nema visinu za dva reda`);
  }
  // Visinu za sadržaj, depeše i bočne panele mjeri useHudHeight (REQ-SW-1348); širina ekrana je ne propisuje.
  assert.doesNotMatch(hud, /--gs-hud-height:/);
});

test('visina HUD-a je na korijenu, a fokus i bočni paneli je poštuju', () => {
  const root = /:root:has\(\.gs-root\) \{([^}]*)\}/.exec(css('game-shell.css'))?.[1] ?? '';
  assert.match(root, /--gs-hud-height:/);
  assert.match(root, /--ui-side-top: var\(--gs-hud-height\)/);
  assert.match(root, /scroll-padding-top: calc\(var\(--gs-hud-height\)/);
  // Ista promjenljiva na .gs-root bi poništila visinu za dva reda.
  assert.doesNotMatch(/\n\.gs-root \{([^}]*)\}/.exec(css('game-shell.css'))[1], /--gs-hud-height/);
});
