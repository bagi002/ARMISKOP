import assert from 'node:assert/strict';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

// Jezik dokumenta za čitače ekrana (REQ-SW-1199, #572): interfejs je na srpskom latinicom, a portali dijaloga
// (GameModal, DispatchTray, TutorialSpotlight) idu u document.body i nasljeđuju oznaku sa <html>.
const frontend = fileURLToPath(new URL('../../../frontend/', import.meta.url));

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = `${dir}/${name}`;
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(jsx?|html)$/.test(name) ? [path] : [];
  });
}

test('index.html deklariše srpski jezik latiničnim pismom', () => {
  const html = readFileSync(`${frontend}index.html`, 'utf8');
  assert.match(html, /<html lang="sr-Latn">/);
});

test('nijedan dio interfejsa ne vraća engleski kao jezik dokumenta', () => {
  const offenders = sourceFiles(`${frontend}src`).filter((path) => /\blang\s*[=:]\s*["'{]?\s*["']?en\b/.test(readFileSync(path, 'utf8')));
  assert.deepEqual(offenders, []);
});
