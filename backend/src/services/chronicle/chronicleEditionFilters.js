import { buildEditorial } from '../../chronicle/chronicleEditorial.js';

// Prikaz i filtriranje arhive hronike: tekst, kategorija, drzava i godina (REQ-SW-240).
function presentChronicleEdition(edition) {
  if (!edition) return null;
  const { content } = edition;
  return {
    turnNumber: edition.turnNumber,
    year: edition.year,
    month: edition.month,
    headline: edition.headline,
    editorial: buildEditorial(content.lead, content.stories ?? []),
    lead: content.lead ?? null,
    stories: content.stories ?? [],
    briefs: content.briefs ?? [],
    more: content.more ?? [],
    frontline: content.frontline ?? [],
    stats: edition.stats ?? []
  };
}

function editionStories(edition) {
  const { content } = edition;
  const all = [content.lead, ...(content.stories ?? []), ...(content.briefs ?? []), ...(content.more ?? []), ...(content.frontline ?? [])].filter(Boolean);
  return [...new Map(all.map((story) => [story.key, story])).values()];
}

function documentText(document) {
  if (!document) return '';
  return [document.preamble, ...(document.sections ?? []).flatMap((section) => section.articles)].join(' ');
}

function matchesStory(story, { q, category, stateId }) {
  if (category && story.category !== category) return false;
  if (stateId && !story.links.some((link) => link.kind === 'state' && link.id === stateId)) return false;
  if (q && !`${story.title} ${story.body} ${(story.details ?? []).join(' ')} ${documentText(story.document)}`.toLowerCase().includes(q)) return false;
  return true;
}

function normalizeQuery(query) {
  const stateId = Number(query.stateId);
  const year = Number(query.year);
  return {
    q: typeof query.q === 'string' && query.q.trim() ? query.q.trim().toLowerCase() : null,
    category: typeof query.category === 'string' && query.category ? query.category : null,
    stateId: Number.isInteger(stateId) && stateId > 0 ? stateId : null,
    year: Number.isInteger(year) && year > 0 ? year : null
  };
}

function filterChronicleEditions(editions, query) {
  const filters = normalizeQuery(query);
  const storyFilterActive = Boolean(filters.q || filters.category || filters.stateId);
  return editions
    .filter((edition) => !filters.year || edition.year === filters.year)
    .map((edition) => {
      const stories = editionStories(edition);
      const matching = storyFilterActive ? stories.filter((story) => matchesStory(story, filters)) : stories;
      return {
        turnNumber: edition.turnNumber,
        year: edition.year,
        month: edition.month,
        headline: edition.headline,
        storyCount: stories.length,
        matchCount: matching.length,
        matchingTitles: storyFilterActive ? matching.slice(0, 3).map((story) => story.title) : []
      };
    })
    .filter((edition) => !storyFilterActive || edition.matchCount > 0);
}

export { editionStories, filterChronicleEditions, presentChronicleEdition };
