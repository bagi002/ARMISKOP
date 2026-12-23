import { CHRONICLE_CATEGORIES, editionStories } from '../chronicleUi.js';

// Članci izdanja pripremljeni za prelom (REQ-SW-1379): dug tekst se siječe na kraju rečenice i nastavlja na drugoj strani.
const LEAD_TEXT_LIMIT = 460;
const STORY_TEXT_LIMIT = 560;
const CHUNK_LIMIT = 420;
const MAX_DETAILS = 7;

// Rez poslije rečenice ili pasusa; bez njih poslije riječi. Dijelovi spojeni daju isti tekst.
function cutText(text, limit) {
  if (text.length <= limit) return [text, ''];
  const window = text.slice(0, limit);
  const sentence = Math.max(...['. ', '! ', '? ', '.\n', '\n'].map((end) => {
    const at = window.lastIndexOf(end);
    return at === -1 ? -1 : at + end.length;
  }));
  const word = window.lastIndexOf(' ') + 1;
  const at = sentence > limit * 0.4 ? sentence : word || limit;
  return [text.slice(0, at), text.slice(at)];
}

function chunkText(text) {
  const chunks = [];
  let rest = text;
  while (rest) {
    const [head, tail] = cutText(rest, CHUNK_LIMIT);
    chunks.push(head);
    rest = tail;
  }
  return chunks;
}

function prepareStory(story, { isLead = false, isOwn = false } = {}) {
  const [body, restBody] = cutText(story.body ?? '', isLead ? LEAD_TEXT_LIMIT : STORY_TEXT_LIMIT);
  const details = story.details ?? [];
  const restDetails = details.length > MAX_DETAILS + 1 ? details.slice(MAX_DETAILS) : [];
  return {
    key: story.key, story, isLead, isOwn, body, restBody, restDetails,
    details: restDetails.length ? details.slice(0, MAX_DETAILS) : details,
    hasDocument: Boolean(story.document),
    isContinued: Boolean(restBody.trim() || restDetails.length || story.document)
  };
}

function sectionOf(story) {
  return CHRONICLE_CATEGORIES.find((entry) => (entry.includes ?? [entry.key]).includes(story.category))?.key ?? 'record';
}

function prepareStories(edition, isOwnStory = () => false) {
  return editionStories(edition).map((story) => ({
    ...prepareStory(story, { isLead: story.key === edition.lead?.key, isOwn: isOwnStory(story) }),
    section: sectionOf(story)
  }));
}

function documentBlocks(entry) {
  const { document } = entry.story;
  if (!document) return [];
  let article = 0;
  const sections = (document.sections ?? []).flatMap((section, index) => [
    { id: `section:${entry.key}:${index}`, kind: 'document-section', title: section.title, keepWithNext: true },
    ...section.articles.map((text) => {
      article += 1;
      return { id: `article:${entry.key}:${article}`, kind: 'document-article', number: article, text };
    })
  ]);
  return [
    { id: `document:${entry.key}`, kind: 'document-head', document, keepWithNext: true },
    ...sections,
    { id: `votes:${entry.key}`, kind: 'document-foot', document, isEmpty: !sections.length }
  ];
}

// Nastavak članka kao niz kratkih blokova koji teku kroz kolone.
function continuationBlocks(entry) {
  if (!entry.isContinued) return [];
  const blocks = [
    { id: `continued:${entry.key}`, kind: 'continued', title: entry.story.title, continues: entry.key, keepWithNext: true },
    ...(entry.restBody.trim() ? chunkText(entry.restBody).map((text, index) => ({ id: `text:${entry.key}:${index}`, kind: 'text', text })) : []),
    ...(entry.restDetails.length ? [{ id: `details:${entry.key}`, kind: 'facts', details: entry.restDetails }] : []),
    ...documentBlocks(entry)
  ];
  return blocks;
}

export { continuationBlocks, cutText, prepareStories, prepareStory };
