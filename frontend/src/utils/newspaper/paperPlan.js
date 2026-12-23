import { CHRONICLE_CATEGORIES } from '../chronicleUi.js';
import { spanWidth } from './paperLayout.js';
import { createPictureDesk, pictureHeight } from './paperPictures.js';
import { continuationBlocks, prepareStories } from './paperStories.js';

// Plan izdanja (REQ-SW-1379): naslovna, rubrike, nastavci i strana sa brojkama, kao blokovi koje prelom slaže po stranama.
const SECTION_HEAD = 50;
const FILLERS = 6;
// Gustina rubrike: prelom proba svaku i zadržava onu poslije koje na strani ostaje najmanje praznine.
const DENSITIES = {
  rich: ['feature', 'story', 'illustrated', 'story', 'illustrated', 'brief', 'brief', 'brief', 'brief'],
  normal: ['feature', 'story', 'brief', 'illustrated', 'brief', 'story', 'brief', 'brief', 'brief', 'brief'],
  compact: ['feature', 'brief', 'story', 'brief', 'brief', 'brief', 'brief', 'brief', 'brief', 'brief', 'brief', 'brief'],
  plain: ['illustrated', 'story', 'brief', 'brief', 'brief', 'brief']
};
const SECTION_ORDER = ['war', 'politics', 'economy', 'industry', 'record'];
const LEVEL_SPAN = { lead: 2, feature: 2 };

function pictureBlock(picture, layout, extra = {}) {
  const width = spanWidth(layout, extra.span ?? 1);
  return { id: `slika:${picture.id}`, kind: 'picture', picture, pictureHeight: pictureHeight(picture, width, extra.span ?? 1), canGrow: picture.kind !== 'chart', ...extra };
}

function storyBlock(entry, level, picture, layout) {
  const span = LEVEL_SPAN[level] ?? 1;
  const shown = level === 'story' || level === 'brief' ? null : picture;
  return {
    id: `${level}:${entry.key}`, kind: 'story', storyKey: entry.key, entry, level, span, picture: shown,
    pictureHeight: shown ? pictureHeight(shown, spanWidth(layout, span), span) : 0,
    canGrow: Boolean(shown) && shown.kind !== 'chart'
  };
}

// Istaknut članak otvara stranu, zatim se smjenjuju članci sa slikom i kratke vijesti.
function composeStories(entries, pictures, layout, density) {
  const cycle = DENSITIES[density] ?? DENSITIES.rich;
  return entries.map((entry, index) => storyBlock(entry, cycle[index % cycle.length], pictures.get(entry.key), layout));
}

function buildFront({ edition, entries, pictures, layout, sections, ownCount }) {
  const lead = entries.find((entry) => entry.isLead);
  const frontKeys = new Set((edition.stories ?? []).map((story) => story.key));
  const index = { id: 'sadrzaj', kind: 'index', edition, sections, ownCount, pinned: layout.columns > 2 ? 'last' : undefined };
  const support = entries.filter((entry) => !entry.isLead && frontKeys.has(entry.key))
    .map((entry, position) => storyBlock(entry, position % 3 === 0 ? 'illustrated' : 'story', pictures.get(entry.key), layout));
  return {
    key: 'front', title: 'Naslovna',
    masthead: { id: 'zaglavlje', kind: 'masthead', edition, span: layout.columns },
    blocks: [lead ? storyBlock(lead, 'lead', pictures.get(lead.key), layout) : { id: 'prazno', kind: 'empty', span: 2 }, index, ...support]
  };
}

function buildBackPage(edition, layout, desk) {
  const charts = Object.values(edition.visuals?.sectionCharts ?? {}).flat();
  const unique = [...new Map(charts.map((chart) => [chart.id, chart])).values()];
  const world = desk.worldMap();
  return {
    key: 'back', title: 'Svijet u brojkama', mode: 'back', isSinglePage: true, headHeight: SECTION_HEAD, startsPage: unique.length + (world ? 2 : 0) >= 3,
    footer: { id: 'impresum', kind: 'imprint', edition, span: layout.columns },
    blocks: [
      ...(world ? [pictureBlock(world, layout, { span: 2 })] : []),
      ...unique.map((chart) => pictureBlock({ kind: 'chart', id: `poredak:${chart.id}`, chart }, layout))
    ]
  };
}

function buildPaperPlan({ edition, simulationId, layout, isOwnStory }) {
  const entries = prepareStories(edition, isOwnStory);
  const desk = createPictureDesk({ edition, seed: `${simulationId}:${edition.turnNumber}` });
  const pictures = new Map(entries.map((entry) => [entry.key, desk.forStory(entry)]));
  const fillersOf = (key) => desk.fillers(key, FILLERS).map((picture) => pictureBlock(picture, layout, { canGrow: true }));
  const categories = [...CHRONICLE_CATEGORIES].sort((a, b) => SECTION_ORDER.indexOf(a.key) - SECTION_ORDER.indexOf(b.key))
    .map(({ key, label }) => ({ key, title: label, entries: entries.filter((entry) => entry.section === key) }))
    .filter((section) => section.entries.length);
  const front = buildFront({
    edition, entries, pictures, layout, ownCount: entries.filter((entry) => entry.isOwn).length,
    sections: categories.map(({ key, title, entries: list }) => ({ key, title, count: list.length }))
  });
  const continued = entries.flatMap(continuationBlocks);
  const back = buildBackPage(edition, layout, desk);
  const sections = [
    ...categories.map((section) => ({
      ...section, headHeight: SECTION_HEAD, mode: 'mosaic', fillers: fillersOf(section.key), densities: Object.keys(DENSITIES),
      compose: (placed, density) => composeStories(section.entries.filter((entry) => !placed.has(entry.key)), pictures, layout, density)
    })),
    ...(continued.length ? [{ key: 'continued', title: 'Nastavci i dokumenti', headHeight: SECTION_HEAD, mode: 'flow', fillers: fillersOf(entries.some((entry) => entry.hasDocument) ? 'politics' : 'back'), compose: () => continued }] : []),
    { ...back, fillers: fillersOf('back'), compose: () => back.blocks }
  ];
  return { front: { ...front, fillers: fillersOf('front') }, sections, entries, pictures };
}

// Svi blokovi koje treba izmjeriti: članak se mjeri u svakom izgledu koji prelom može da mu dodijeli.
function listMeasuredBlocks(plan, layout) {
  const variants = plan.sections.filter((section) => section.mode === 'mosaic').flatMap((section) => section.entries
    .flatMap((entry) => ['feature', 'illustrated', 'story', 'brief'].map((level) => storyBlock(entry, level, plan.pictures.get(entry.key), layout))));
  const others = plan.sections.filter((section) => section.mode !== 'mosaic').flatMap((section) => section.compose(new Set()));
  const fillers = [plan.front, ...plan.sections].flatMap((section) => section.fillers ?? []);
  const footers = plan.sections.map((section) => section.footer).filter(Boolean);
  const all = [plan.front.masthead, ...plan.front.blocks, ...variants, ...others, ...fillers, ...footers];
  return [...new Map(all.map((block) => [block.id, block])).values()];
}

export { buildPaperPlan, listMeasuredBlocks };
