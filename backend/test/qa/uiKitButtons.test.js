import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, extname } from 'node:path';
import test from 'node:test';

// REQ-SW-618: nema starog className="button ..." ni CSS .button / .panel-grid.
const FRONTEND = new URL('../../../frontend/src/', import.meta.url).pathname;
const STYLES = join(FRONTEND, 'styles');

function walk(dir, filter, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, filter, out);
    else if (filter(name, path)) out.push(path);
  }
  return out;
}

test('jsx ne koristi className button kit (primary/secondary/ghost/danger)', () => {
  const offenders = walk(FRONTEND, (name) => extname(name) === '.jsx')
    .flatMap((file) => {
      const text = readFileSync(file, 'utf8');
      const hits = [];
      const re = /className=\{?["'`]([^"'`]*\bbutton\b[^"'`]*)["'`]/g;
      let match;
      while ((match = re.exec(text))) {
        const cls = match[1];
        if (/(^|\s)button(\s|$)/.test(cls) && /(primary|secondary|ghost|danger|small)/.test(cls)) {
          hits.push(`${file.replace(FRONTEND, '')}:${cls}`);
        }
      }
      return hits;
    });
  assert.deepEqual(offenders, []);
});

test('CSS nema selektora .button ni .panel-grid', () => {
  const offenders = walk(STYLES, (name) => name.endsWith('.css'))
    .flatMap((file) => {
      const lines = readFileSync(file, 'utf8').split('\n');
      return lines
        .map((line, index) => {
          if (line.includes('panel-grid')) return `${file.replace(STYLES, 'styles/')}:${index + 1}`;
          if (/(^|[^\w-])\.button([\s.{:,]|$)/.test(line)) return `${file.replace(STYLES, 'styles/')}:${index + 1}`;
          return null;
        })
        .filter(Boolean);
    });
  assert.deepEqual(offenders, []);
});

test('GameButton je izvor dugmadi UI kita', () => {
  const button = readFileSync(join(FRONTEND, 'components/ui/GameButton.jsx'), 'utf8');
  assert.match(button, /ui-button/);
  assert.match(button, /variant-/);
  const kit = readFileSync(join(STYLES, 'ui-kit.css'), 'utf8');
  assert.match(kit, /\.ui-button\b/);
  assert.match(kit, /\.ui-button\.variant-primary/);
});
