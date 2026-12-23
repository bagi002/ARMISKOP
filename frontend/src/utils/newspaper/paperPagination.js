import { packBalanced, packBlocks } from './paperColumns.js';
import { MIN_FILLER, columnRules, settleColumns } from './paperSettle.js';

// Prelom lista (REQ-SW-1379): od izmjerenih članaka pravi strane bez pomjeranja sadržaja. Svaki članak je na tačno jednoj strani.
const ZONE_GAP = 16;
const NEXT_SECTION_SHARE = 0.3;
const MAX_FILLER_PICTURE = 300;
// Slika glavne vijesti se smije smanjiti da ona sama, pa još vijesti, stane na naslovnu.
const LEAD_SHRINKS = [0, 0.2, 0.35];
const LEAD_LAST_SHRINKS = [0.5, 0.65, 0.8];
// Prednost gustinama sa velikom slikom: raspored bez nje mora ostaviti znatno manje praznine.
const DENSITY_BIAS = { compact: 1.1, plain: 1.35 };

const usedArea = (items) => items.reduce((sum, item) => sum + (item.block.kind === 'picture' && item.isFiller ? 0 : item.height * item.span), 0);

// Strana na kojoj sljedeća rubrika nije stala dopunjava se do dna; `reopen` čuva šta je potrebno za novo poravnanje.
function closePage(book, layout) {
  const page = book.at(-1);
  const zone = page?.zones.at(-1);
  const free = page ? layout.contentHeight - page.cursor + ZONE_GAP : 0;
  if (!zone?.reopen || free <= ZONE_GAP) return;
  const height = zone.height + free;
  const settled = settleColumns({ items: zone.items.map((item) => ({ ...item })) }, { columns: layout.columns, height, ...zone.reopen() });
  page.zones[page.zones.length - 1] = { ...zone, height, items: settled.items, rules: columnRules(settled.items, layout.columns, height), reopen: null };
  page.cursor = layout.contentHeight + ZONE_GAP;
}

function openPage(book, section, layout) {
  closePage(book, layout);
  const page = { number: book.length + 1, section: { key: section.key, title: section.title }, zones: [], cursor: 0 };
  book.push(page);
  return page;
}

// Proba prelama na kopiji, pa se zadrži samo najbolja varijanta rubrike.
function copyBook(book) {
  return book.map((page, index) => (index === book.length - 1 ? { ...page, zones: [...page.zones] } : page));
}

// Dopuna praznine: slika iz teme rubrike isječena na mjeru. `rest()` je izvor sa slikama koje još nisu iskorištene.
function createFillerSource(section, heightOf) {
  const pool = [...(section.fillers ?? [])];
  const takeFiller = (free) => {
    if (!pool.length) return null;
    const block = pool.shift();
    const nominal = heightOf(block);
    const caption = nominal - block.pictureHeight;
    const isSplit = free > MAX_FILLER_PICTURE + caption && free < (MIN_FILLER + caption) * 2;
    const target = isSplit ? Math.floor(free / 2) : Math.min(free, MAX_FILLER_PICTURE + caption);
    return { block, height: target, growth: target - nominal };
  };
  takeFiller.rest = () => createFillerSource({ fillers: pool }, heightOf);
  return takeFiller;
}

function addZone(page, { section, packed, height, headHeight, isContinued, layout, options, reopen = null }) {
  const zone = settleColumns({ items: packed.items }, { columns: layout.columns, height, ...options });
  page.zones.push({
    section: section.key, title: headHeight ? section.title : null, isContinued, top: page.cursor, headHeight, height,
    items: zone.items, rules: columnRules(zone.items, layout.columns, height), reopen
  });
  page.cursor += headHeight + height + ZONE_GAP;
  return height * layout.columns - usedArea(zone.items);
}

// Blok viši od cijele strane ne može da stane ni na praznu: dobija stranu i vlastito pomjeranje, da se tekst ne izgubi.
function clampOversized(blocks, limit, heightOf, columns) {
  const first = blocks[0];
  if (!first || heightOf(first) <= limit) return null;
  return { items: [{ block: first, column: 0, span: Math.min(first.span ?? 1, columns), y: 0, height: limit, isClamped: true }], rest: blocks.slice(1) };
}

// Vraća neiskorištenu površinu, po kojoj se porede varijante iste rubrike.
function placeSection(book, section, blocks, { layout, heightOf, pictureOf }) {
  const takeFiller = createFillerSource(section, heightOf);
  const reserved = section.footer ? heightOf(section.footer) + ZONE_GAP : 0;
  let queue = blocks;
  let isContinued = false;
  let isForced = Boolean(section.startsPage);
  let waste = 0;
  while (queue.length) {
    const room = layout.contentHeight - (book.at(-1)?.cursor ?? layout.contentHeight);
    const needsPage = isForced || isContinued || room < layout.contentHeight * NEXT_SECTION_SHARE;
    const page = needsPage ? openPage(book, section, layout) : book.at(-1);
    // Na strani nastavka rubriku već kaže zaglavlje strane.
    const headHeight = isContinued ? 0 : section.headHeight ?? 0;
    const limit = layout.contentHeight - page.cursor - headHeight - reserved;
    const options = { columns: layout.columns, limit, heightOf, mode: section.mode, fromRight: page.number % 2 === 1 };
    let packed = packBalanced(queue, options);
    if (!packed.items.length && !needsPage) {
      isForced = true;
      continue;
    }
    isForced = false;
    if (!packed.items.length) packed = clampOversized(queue, limit, heightOf, layout.columns) ?? { items: [], rest: [] };
    const isFinal = !packed.rest.length || section.isSinglePage;
    const roomAfter = limit - (packed.height ?? limit) - ZONE_GAP;
    const staysOpen = isFinal && !section.closesPage && roomAfter >= layout.contentHeight * NEXT_SECTION_SHARE;
    if (!staysOpen && isFinal && section.mode !== 'flow') packed = packBlocks(queue, options).items.length ? packBlocks(queue, options) : packed;
    waste += addZone(page, {
      section, packed, height: staysOpen ? packed.height : limit, headHeight, isContinued, layout,
      options: section.mode === 'flow' && !isFinal ? {} : { takeFiller, pictureOf },
      reopen: staysOpen ? () => ({ takeFiller: takeFiller.rest(), pictureOf }) : null
    });
    queue = isFinal ? [] : packed.rest;
    isContinued = true;
  }
  if (section.footer) placeFooter(book, section, layout, heightOf);
  return waste;
}

function placeFooter(book, section, layout, heightOf) {
  const height = heightOf(section.footer);
  const page = book.length && layout.contentHeight - book.at(-1).cursor >= height ? book.at(-1) : openPage(book, section, layout);
  page.zones.push({
    section: section.key, title: null, isContinued: true, top: layout.contentHeight - height, headHeight: 0, height, rules: [],
    items: [{ block: section.footer, column: 0, span: layout.columns, y: 0, height }]
  });
  page.cursor = layout.contentHeight;
}

function packFront(front, layout, limit, heightOf) {
  let best = null;
  const hasLead = (packed) => packed.items.some(({ block }) => block.level === 'lead');
  // Glavna vijest vrijedi više od svih ostalih; zatim se broji koliko je vijesti stalo.
  const scoreOf = (packed) => packed.items.length + (hasLead(packed) ? 100 : 0);
  [...LEAD_SHRINKS, ...LEAD_LAST_SHRINKS].forEach((share, index) => {
    if (index >= LEAD_SHRINKS.length && hasLead(best)) return;
    const shrink = (block) => (block.level === 'lead' && block.canGrow ? Math.round(block.pictureHeight * share) : 0);
    const packed = packBlocks(front.blocks, { columns: layout.columns, limit, mode: 'mosaic', heightOf: (block) => heightOf(block) - shrink(block) });
    packed.items.forEach((item) => { item.growth = -shrink(item.block); });
    if (!best || scoreOf(packed) > scoreOf(best)) best = packed;
  });
  return best;
}

function placeFront(book, front, { layout, heightOf, pictureOf }) {
  const page = openPage(book, front, layout);
  page.masthead = { block: front.masthead };
  page.cursor = heightOf(front.masthead) + ZONE_GAP;
  const limit = layout.contentHeight - page.cursor;
  const best = packFront(front, layout, limit, heightOf);
  const packed = best.items.length ? best : clampOversized(front.blocks, limit, heightOf, layout.columns) ?? best;
  addZone(page, { section: front, packed, height: limit, headHeight: 0, isContinued: false, layout, options: { takeFiller: createFillerSource(front, heightOf), pictureOf } });
  return new Set(packed.items.map((item) => item.block.storyKey).filter(Boolean));
}

// `plan`: { front, sections: [{ key, title, mode, compose(placedKeys, density), densities, fillers }] }; `heightOf(block)` daje izmjerenu visinu.
function paginatePaper(plan, layout, heightOf) {
  let book = [];
  const context = { layout, heightOf, pictureOf: (block) => (block.canGrow ? block.pictureHeight : 0) };
  const placed = placeFront(book, plan.front, context);
  plan.sections.forEach((source, index) => {
    const next = plan.sections[index + 1];
    const section = { ...source, startsPage: index === 0 || source.startsPage, closesPage: !next || next.startsPage };
    let best = null;
    (section.densities ?? [undefined]).forEach((density) => {
      const trial = copyBook(book);
      const waste = placeSection(trial, section, section.compose(placed, density), context) * (DENSITY_BIAS[density] ?? 1);
      if (!best || waste < best.waste) best = { book: trial, waste };
    });
    book = best.book;
  });
  return book;
}

// Gdje je koji članak: za sadržaj, „nastavak na strani“ i skok na sopstvene države.
function indexPages(pages) {
  const storyPages = new Map();
  const continuationPages = new Map();
  const sectionPages = new Map();
  pages.forEach((page) => page.zones.forEach((zone) => {
    if (!sectionPages.has(zone.section)) sectionPages.set(zone.section, page.number);
    zone.items.forEach(({ block }) => {
      if (block.storyKey && !storyPages.has(block.storyKey)) storyPages.set(block.storyKey, page.number);
      if (block.continues && !continuationPages.has(block.continues)) continuationPages.set(block.continues, page.number);
    });
  }));
  return { storyPages, continuationPages, sectionPages };
}

export { indexPages, paginatePaper };
