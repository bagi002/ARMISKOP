import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import test from 'node:test';
import { brotliDecompressSync } from 'node:zlib';
import { whenMapFontReady } from '../../../frontend/src/utils/mapRenderer/mapFonts.js';

// REQ-SW-951: fontovi se isporucuju uz igru, rade bez interneta i imaju nasa slova.
const FRONTEND = new URL('../../../frontend/', import.meta.url);
const FONTS = new URL('src/assets/fonts/', FRONTEND);
const STYLES = new URL('src/styles/', FRONTEND);
const REQUIRED = 'čćšžđČĆŠŽĐabcxyzABCXYZ0123456789€„“–·';
const fontsCss = readFileSync(new URL('ui-fonts.css', STYLES), 'utf8');
const fontFiles = [...fontsCss.matchAll(/url\('\.\.\/assets\/fonts\/([^']+)'\)/g)].map((match) => match[1]);

// Tabela cmap se u WOFF2 ne transformise, pa je dovoljno naci njen pomak poslije Brotli raspakivanja.
function readCmap(buffer) {
  assert.equal(buffer.toString('latin1', 0, 4), 'wOF2');
  const tableCount = buffer.readUInt16BE(12);
  let position = 48;
  const base128 = () => {
    let value = 0;
    for (;;) {
      const byte = buffer[position++];
      value = value * 128 + (byte & 0x7f);
      if (!(byte & 0x80)) return value;
    }
  };
  let offset = 0;
  let cmap = null;
  for (let index = 0; index < tableCount; index += 1) {
    const flags = buffer[position++];
    const known = flags & 0x3f;
    let tag = known;
    if (known === 63) { tag = buffer.toString('latin1', position, position + 4); position += 4; }
    const version = flags >> 6;
    const original = base128();
    // glyf (10) i loca (11): verzija 3 znaci bez transformacije; ostale tabele: verzija 0.
    const transformed = known === 10 || known === 11 ? version !== 3 : version !== 0;
    const length = transformed ? base128() : original;
    if (tag === 0) cmap = { offset, length };
    offset += length;
  }
  const data = brotliDecompressSync(buffer.subarray(position, position + buffer.readUInt32BE(20)));
  return data.subarray(cmap.offset, cmap.offset + cmap.length);
}

function hasGlyph(cmap, codePoint) {
  for (let index = 0; index < cmap.readUInt16BE(2); index += 1) {
    const table = cmap.subarray(cmap.readUInt32BE(4 + index * 8 + 4));
    const format = table.readUInt16BE(0);
    if (format === 12) {
      for (let group = 0; group < table.readUInt32BE(12); group += 1) {
        const at = 16 + group * 12;
        if (codePoint >= table.readUInt32BE(at) && codePoint <= table.readUInt32BE(at + 4)) return table.readUInt32BE(at + 8) + codePoint - table.readUInt32BE(at) > 0;
      }
    } else if (format === 4) {
      const size = table.readUInt16BE(6);
      for (let at = 0; at < size; at += 2) {
        if (codePoint > table.readUInt16BE(14 + at)) continue;
        const start = table.readUInt16BE(16 + size + at);
        if (codePoint < start) break;
        const rangeAt = 16 + size * 3 + at;
        const range = table.readUInt16BE(rangeAt);
        const glyph = range ? table.readUInt16BE(rangeAt + range + (codePoint - start) * 2) : codePoint + table.readUInt16BE(16 + size * 2 + at);
        if (glyph & 0xffff) return true;
        break;
      }
    }
  }
  return false;
}

test('lokalni fontovi postoje i imaju č, ć, š, ž, đ, velika slova i cifre', () => {
  assert.equal(fontFiles.length, 9);
  assert.deepEqual(fontFiles.toSorted(), readdirSync(FONTS).filter((name) => name.endsWith('.woff2')).toSorted());
  // Barlow Condensed i Newsreader dolaze u podskupovima latin i latin-ext.
  const faces = new Map();
  for (const file of fontFiles) {
    const face = file.replace(/-latin(-ext)?\.woff2$/, '');
    faces.set(face, [...(faces.get(face) ?? []), file]);
  }
  assert.equal(faces.size, 6);
  for (const [face, files] of faces) {
    const cmaps = files.map((file) => readCmap(readFileSync(new URL(file, FONTS))));
    assert.deepEqual([...REQUIRED].filter((letter) => !cmaps.some((cmap) => hasGlyph(cmap, letter.codePointAt(0)))), [], face);
    assert.equal(cmaps.some((cmap) => hasGlyph(cmap, 0x4e00)), false, 'citac prepoznaje znak koji font nema');
  }
});

test('ukupna veličina fontova ostaje razumna', () => {
  const sizes = { ui: 0, paper: 0 };
  for (const file of fontFiles) {
    const group = file.startsWith('Newsreader-') ? 'paper' : 'ui';
    sizes[group] += readFileSync(new URL(file, FONTS)).length;
  }
  assert.ok(sizes.ui < 450_000, `${sizes.ui} B`);
  assert.ok(sizes.paper < 100_000, `${sizes.paper} B`);
});

test('OFL licence su isporučene uz sve fontove', () => {
  for (const name of ['SourceSans3-OFL.txt', 'SourceSerif4-OFL.txt']) {
    const text = readFileSync(new URL(name, FONTS), 'utf8');
    assert.match(text, /SIL OPEN FONT LICENSE/i);
    assert.match(text, /Adobe/);
  }
  for (const name of ['BarlowCondensed-OFL.txt', 'Newsreader-OFL.txt']) {
    assert.match(readFileSync(new URL(name, FONTS), 'utf8'), /SIL OPEN FONT LICENSE/i);
  }
});

test('index.html i CSS ne učitavaju ništa sa interneta', () => {
  const sources = [['index.html', readFileSync(new URL('index.html', FRONTEND), 'utf8')],
    ...readdirSync(STYLES).filter((name) => name.endsWith('.css')).map((name) => [name, readFileSync(new URL(name, STYLES), 'utf8')])];
  for (const [name, text] of sources) {
    const code = text.replace(/\/\*[\s\S]*?\*\//g, '');
    assert.doesNotMatch(code, /(?:https?:)?\/\/[a-z0-9-]+\./i, name);
    assert.doesNotMatch(code, /Oswald|Share Tech|Open Sans/, name);
  }
  assert.match(sources[0][1], /rel="preload" href="\/src\/assets\/fonts\/SourceSans3VF-Upright\.ttf\.woff2"/);
});

test('svaki blok sa fontom za brojeve ima tabularne cifre', () => {
  const offenders = readdirSync(STYLES).filter((name) => name.endsWith('.css') && name !== 'ui-tokens.css').flatMap((name) => {
    const css = readFileSync(new URL(name, STYLES), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .filter(([, , body]) => /font(?:-family)?:[^;]*-mono\)/.test(body) && !/font-variant-numeric: tabular-nums/.test(body.slice(body.lastIndexOf('-mono)'))))
      .map(([, selector]) => `${name}: ${selector.trim()}`);
  });
  assert.deepEqual(offenders, []);
});

test('canvas mapa se ponovo crta kada font stigne, a bez podrške ostaje na zamjenskom', async () => {
  let draws = 0;
  const draw = () => { draws += 1; };
  whenMapFontReady(draw, undefined);
  whenMapFontReady(draw, { check: () => true, load: () => Promise.resolve() });
  whenMapFontReady(draw, { check: () => false, load: () => Promise.reject(new Error('nema')) });
  await Promise.resolve();
  assert.equal(draws, 0);
  whenMapFontReady(draw, { check: () => false, load: () => Promise.resolve([]) });
  await new Promise((resolve) => setTimeout(resolve));
  assert.equal(draws, 1);
});
