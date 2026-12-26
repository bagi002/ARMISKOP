import assert from 'node:assert/strict';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { loadFrontendModule } from '../helpers/frontendRenderHarness.js';

// REQ-SW-1379 (Issue #880): izdanje se prelama na strane bez skrola, a nijedna vijest se ne gubi.
const load = (name) => loadFrontendModule(fileURLToPath(new URL(`../../../frontend/src/utils/newspaper/${name}`, import.meta.url)));
const { buildPaperViews, describeView, resolvePaperKey, resolvePaperLayout, viewOfPage } = load('paperLayout.js');
const { buildPaperPlan, listMeasuredBlocks } = load('paperPlan.js');
const { indexPages, paginatePaper } = load('paperPagination.js');
const { cutText, prepareStories } = load('paperStories.js');

const CATEGORIES = ['war', 'politics', 'un', 'economy', 'industry', 'record'];
const sentence = (index) => `Rečenica broj ${index} govori o promjeni na terenu. `;
const text = (count) => Array.from({ length: count }, (_, index) => sentence(index)).join('');

function makeEdition(count, { leadSentences = 6, document = null } = {}) {
  const story = (index) => ({
    key: `vijest:${index}`, type: 'army_growth', category: CATEGORIES[index % CATEGORIES.length], title: `Naslov ${index}`,
    body: text(1 + (index * 7) % 14), details: Array.from({ length: index % 5 }, (_, line) => `Stavka ${line}`), links: [{ kind: 'state', id: index % 4 + 1, label: 'Alfa' }]
  });
  const stories = Array.from({ length: count }, (_, index) => story(index + 1));
  return {
    turnNumber: 12, month: 4, year: 1967, headline: 'Glavna vijest', editorial: null, stats: [], visuals: null,
    lead: { ...story(0), key: 'glavna', title: 'Glavna vijest', body: text(leadSentences), document },
    stories: stories.slice(0, 6), briefs: stories.slice(6, 14), more: stories.slice(14), frontline: stories.filter((item) => item.category === 'war')
  };
}

// Visina po broju znakova i širini bloka: dovoljno blizu pravoj da prelom ima šta da slaže.
function estimateHeight(block, layout) {
  if (block.kind === 'masthead') return 250;
  if (block.kind === 'index') return 330;
  if (block.kind === 'picture') return block.pictureHeight + 40;
  if (block.kind !== 'story') return 40 + Math.ceil((block.text ?? '').length / 45) * 20;
  const perLine = 42 * (block.span ?? 1);
  return 80 + (block.pictureHeight ?? 0) + Math.ceil(block.entry.body.length / perLine) * 22 + block.entry.details.length * 24;
}

function layOut(edition, size = { width: 1900, height: 1016 }) {
  const layout = resolvePaperLayout(size);
  const plan = buildPaperPlan({ edition, simulationId: 9, layout, isOwnStory: (story) => story.links.some((link) => link.id === 1) });
  return { layout, plan, pages: paginatePaper(plan, layout, (block) => estimateHeight(block, layout)) };
}

const blocksOf = (pages) => pages.flatMap((page) => page.zones.flatMap((zone) => zone.items.map((item) => item.block)));

test('svaka vijest je u novinama tačno jednom, a glavna je na naslovnoj', () => {
  for (const [count, size] of [[0], [3], [14], [48], [48, { width: 1320, height: 700 }], [20, { width: 640, height: 900 }]]) {
    const edition = makeEdition(count);
    const { pages } = layOut(edition, size);
    const placed = blocksOf(pages).filter((block) => block.kind === 'story').map((block) => block.storyKey);
    const expected = prepareStories(edition).map((entry) => entry.key);
    assert.deepEqual([...placed].sort(), [...expected].sort(), `${count} vijesti`);
    assert.equal(indexPages(pages).storyPages.get('glavna'), 1, `${count} vijesti: glavna je na naslovnoj`);
  }
});

test('dug članak i dokument se nastavljaju na drugoj strani bez izgubljenog teksta', () => {
  const document = { number: 4, title: 'Rezolucija', typeLabel: 'Rezolucija', preamble: 'Uvod.', sections: [{ title: 'Obaveze', articles: Array.from({ length: 9 }, (_, index) => `Tačka ${index}.`) }], footer: [] };
  const edition = makeEdition(8, { leadSentences: 60, document });
  const { pages, plan } = layOut(edition);
  const entry = plan.entries.find((item) => item.key === 'glavna');
  assert.equal(entry.body + entry.restBody, edition.lead.body);
  const later = blocksOf(pages.slice(1));
  assert.equal(later.filter((block) => block.kind === 'document-article').length, 9);
  assert.ok(indexPages(pages).continuationPages.get('glavna') > 1);
  const continued = later.filter((block) => block.kind !== 'story' && block.id.includes('glavna') && block.text).map((block) => block.text).join('');
  assert.ok(continued.includes(sentence(59).trim()), 'posljednja rečenica je u nastavku');
});

test('nijedan red blokova ne prelazi dno strane', () => {
  const { layout, pages } = layOut(makeEdition(48));
  pages.forEach((page, index) => {
    const used = page.zones.reduce((sum, zone) => sum + zone.height, 0);
    assert.ok(used <= layout.contentHeight + 1, `strana ${index + 1}: ${used} od ${layout.contentHeight}`);
  });
  assert.ok(pages.length < 16, `48 vijesti staje na ${pages.length} strana`);
});

test('skriveno mjerenje pokriva svaki blok koji prelom postavi', () => {
  const { layout, pages, plan } = layOut(makeEdition(20));
  const measured = new Set(listMeasuredBlocks(plan, layout).map((block) => block.id));
  assert.deepEqual(blocksOf(pages).filter((block) => !measured.has(block.id)).map((block) => block.id), []);
});

test('naslovna je sama, zatim idu parovi strana; uzak ekran lista stranu po stranu', () => {
  assert.deepEqual(buildPaperViews(6, true), [[null, 1], [2, 3], [4, 5], [6, null]]);
  assert.deepEqual(buildPaperViews(2, false), [[null, 1], [null, 2]]);
  assert.equal(viewOfPage(buildPaperViews(6, true), 5), 2);
  assert.equal(describeView([2, 3], 6), 'Strane 2–3 od 6');
  assert.equal(resolvePaperLayout({ width: 1920, height: 1016 }).isSpread, true);
  assert.equal(resolvePaperLayout({ width: 1000, height: 900 }).isSpread, false);
  const full = resolvePaperLayout({ width: 1920, height: 1030 });
  assert.ok(full.pageHeight > 1000 && full.pageWidth > 850, 'strana na 1920×1080 zauzima visinu ekrana');
});

test('tastatura lista, a prečice pregledača ostaju njegove', () => {
  assert.deepEqual(['ArrowRight', 'PageDown', 'ArrowLeft', 'PageUp', 'Home', 'End', 'a'].map((key) => resolvePaperKey({ key })), ['next', 'next', 'previous', 'previous', 'first', 'last', null]);
  assert.equal(resolvePaperKey({ key: 'ArrowLeft', altKey: true }), null);
});

test('rez teksta čuva svaki znak i bira kraj rečenice', () => {
  const body = text(30);
  const [head, tail] = cutText(body, 460);
  assert.equal(head + tail, body);
  assert.match(head, /\. $/);
  const solid = 'x'.repeat(900);
  assert.equal(cutText(solid, 460).join(''), solid);
});
