import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import test from 'node:test';
import { buildFeedbackMarkdown } from '../../src/services/feedback/feedbackMarkdown.js';
import { parseTicketContent } from '../../src/services/feedback/feedbackParse.js';
import { matchesSearch } from '../../../frontend/src/utils/searchText.js';
import { isTransientNotFound } from '../../../frontend/src/utils/fetchRetry.js';
import { collectPlayerTexts, findPlainWords } from '../helpers/playerTextScanner.js';

// REQ-SW-1437 (Issue #873): tekst koji igrač vidi ima kvačice i ijekavicu, na serveru, u Hronici i u nazivima mapa.
const texts = collectPlayerTexts();
// Oznake fotografija su ključevi, a naslovi su prenijeti iz izvora; stari naslovi prijava i odgovora čitaju ranije zapise.
const NOT_SHOWN = /newspaper\/photo|feedbackParse\.js|RightsAnswerDetail\.jsx/;

test('nijedan tekst u igri nema riječ bez kvačica koja drugdje u igri postoji sa njima', () => {
  assert.ok(texts.length > 20000);
  assert.deepEqual(findPlainWords(texts, NOT_SHOWN), []);
});

test('provjera hvata novu riječ, a ispravnu riječ istog oblika propušta', () => {
  const added = [...texts, { text: 'Placanje kasni', file: 'novo.js', line: 1 }, { text: 'Najviše sto vojnika', file: 'novo.js', line: 2 }];
  assert.deepEqual(findPlainWords(added, NOT_SHOWN), ['novo.js:1 Placanje → plaćanje']);
});

test('nema ekavskih oblika', () => {
  const ekavian = /(?<![\p{L}\d_./-])(gde|ovde|uvek|dve|obe|sledeć\p{L}*|posle|vrednost\p{L}*|zahtev\p{L}*|menja|menjati|promen\p{L}*|izmen\p{L}*|zamen\p{L}*|mesto|mesta|svet[au]?|vreme|deo|udeo|pobed\p{L}*|raspodel\p{L}*|podel\p{L}*|usmeren\p{L}*|mer[aeu]|cen[aeu])(?![\p{L}\d_./-])/iu;
  const found = texts.filter(({ file, text }) => !NOT_SHOWN.test(file) && ekavian.test(text));
  assert.deepEqual(found.map(({ file, line, text }) => `${file}:${line} ${text.match(ekavian)[0]}`), []);
});

test('nazivi država, gradova, vojski i nacija na ugrađenim mapama imaju kvačice', () => {
  const dir = fileURLToPath(new URL('../../src/presets/maps/', import.meta.url));
  const names = readdirSync(dir).flatMap((file) => {
    const { states, scenario, name } = JSON.parse(readFileSync(dir + file, 'utf8'));
    const list = [];
    const walk = (value) => {
      if (typeof value === 'string') { if (/\s|^\p{Lu}/u.test(value)) list.push(value); } else if (value && typeof value === 'object') {
        for (const [key, child] of Object.entries(value)) { if (/^\p{Lu}/u.test(key)) list.push(key); walk(child); }
      }
    };
    walk([name, states, scenario]);
    return list.map((text) => ({ text, file, line: 0 }));
  });
  for (const name of ['Mađarska', 'Kraljevina Grčka', 'Paraćin', 'Uroševac', 'Đakovica', 'Niš', 'Njemačka', 'Španija', 'Riječne Zemlje']) assert.ok(names.some(({ text }) => text === name), name);
  // Vraca je grad u Bugarskoj, a ne oblik glagola „vraća“.
  assert.deepEqual(findPlainWords([...texts, ...names], /\.jsx?$/).filter((entry) => !entry.includes(' Vraca ')), []);
  assert.deepEqual(names.filter(({ text }) => /dj/i.test(text)).map(({ text }) => text), []);
});

test('pretraga nalazi naziv sa kvačicama i kada se kucaju obična slova', () => {
  for (const [query, name] of [['nis', 'Niš'], ['Niš', 'Niš'], ['djakov', 'Đakovica'], ['madjarska', 'Mađarska'], ['', 'Bilo šta']]) assert.ok(matchesSearch(query, name), query);
  assert.equal(matchesSearch('pec', 'Niš', null), false);
});

test('poruke koje kod prepoznaje i ranije sačuvane prijave rade i poslije ispravke', () => {
  assert.equal(isTransientNotFound(new Error('Simulacija nije pronađena.')), true);
  const entry = { type: 'bug', title: 'T', createdAt: '2026-01-01', pagePath: '/', problem: 'P', solution: 'R', consoleLog: 'log' };
  const current = buildFeedbackMarkdown(entry);
  const older = current.replace('Predlog rješenja', 'Predlog resenja').replace('Konzola pregledača', 'Konzola pregledaca');
  for (const content of [current, older]) assert.equal(parseTicketContent(content, 'a.md', 'open').solution, 'R');
});
