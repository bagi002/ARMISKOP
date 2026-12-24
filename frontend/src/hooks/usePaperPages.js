import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import useChoice from './useChoice';
import { buildPaperViews } from '../utils/newspaper/paperLayout';
import { indexPages, paginatePaper } from '../utils/newspaper/paperPagination';
import { isReaderStory, personalizeEdition } from '../utils/newspaper/paperReader';
import { buildPaperPlan, listMeasuredBlocks } from '../utils/newspaper/paperPlan';
import { textSize } from '../utils/screenPreferences';

const EMPTY_PLACES = { storyPages: new Map(), continuationPages: new Map(), sectionPages: new Map(), ownPages: [] };
const NO_VIEWS = [];

// Slog lista. Mjere vrijede tek kad je učitan; bez podrške za učitavanje fontova prelama se odmah.
const PAPER_FONTS = ["400 16px 'Newsreader'", "700 16px 'Newsreader'", "400 14px 'Source Sans 3'"];
const FONT_SAMPLE = 'Hronika svijeta čćšžđ';
const FONT_WAIT_MS = 1500;

function areFontsLoaded() {
  const fonts = globalThis.document?.fonts;
  return !fonts?.check || PAPER_FONTS.every((font) => fonts.check(font, FONT_SAMPLE));
}

function useFontsReady() {
  const [isReady, setReady] = useState(areFontsLoaded);
  useEffect(() => {
    if (isReady) return undefined;
    let isActive = true;
    const finish = () => { if (isActive) setReady(true); };
    const timer = setTimeout(finish, FONT_WAIT_MS);
    Promise.all(PAPER_FONTS.map((font) => document.fonts.load(font, FONT_SAMPLE))).then(finish, finish);
    return () => {
      isActive = false;
      clearTimeout(timer);
    };
  }, [isReady]);
  return isReady;
}

function preloadPhotos(pages) {
  if (typeof Image === 'undefined') return;
  pages.flatMap((page) => page.zones.flatMap((zone) => zone.items)).forEach(({ block }) => {
    if (block.picture?.kind === 'photo') new Image().src = block.picture.photo.src;
  });
}

// Prelom izdanja: skriveno mjerenje blokova, raspored po stranama i brojevi strana za veze unutar lista.
function usePaperPages({ edition, simulationId, layout, ownsState }) {
  const measureRef = useRef(null);
  const areFontsReady = useFontsReady();
  const letters = useChoice(textSize);
  const plan = useMemo(() => {
    if (!layout) return null;
    const isOwnStory = (story) => isReaderStory(story, ownsState, edition.subjects);
    return buildPaperPlan({ edition: personalizeEdition(edition, isOwnStory), simulationId, layout, isOwnStory });
    // Druga veličina slova traži novo mjerenje, iako je sadržaj isti (REQ-SW-1456).
  }, [edition, layout, letters, ownsState, simulationId]);
  const blocks = useMemo(() => (plan ? listMeasuredBlocks(plan, layout) : null), [layout, plan]);
  const [result, setResult] = useState({ plan: null, pages: null });
  const isCurrent = result.plan === plan;

  useLayoutEffect(() => {
    if (!plan || isCurrent || !areFontsReady || !measureRef.current) return;
    const heights = new Map(Array.from(measureRef.current.childNodes, (node) => [node.getAttribute('data-block'), Math.ceil(node.offsetHeight || 0)]));
    const pages = paginatePaper(plan, layout, (block) => heights.get(block.id) ?? 0);
    setResult({ plan, pages });
    preloadPhotos(pages);
  }, [areFontsReady, isCurrent, layout, plan]);

  const pages = result.plan === plan ? result.pages : null;
  const places = useMemo(() => {
    if (!pages) return EMPTY_PLACES;
    const index = indexPages(pages);
    const own = new Set(plan.entries.filter((entry) => entry.isOwn).map((entry) => index.storyPages.get(entry.key)).filter(Boolean));
    return { ...index, ownPages: [...own].sort((a, b) => a - b) };
  }, [pages, plan]);
  const views = useMemo(() => (pages ? buildPaperViews(pages.length, layout.isSpread) : NO_VIEWS), [layout, pages]);
  const sections = useMemo(() => (plan ? [
    { key: 'front', title: 'Naslovna', page: 1, hasPage: true },
    ...plan.sections.map((section) => ({
      key: section.key, title: section.title, count: section.entries?.length, page: places.sectionPages.get(section.key) ?? 1, hasPage: places.sectionPages.has(section.key)
    }))
  ] : []), [places, plan]);

  return { pages, views, places, sections, ownCount: plan?.entries.filter((entry) => entry.isOwn).length ?? 0, measured: isCurrent || !areFontsReady ? null : blocks, measureRef };
}

export default usePaperPages;
