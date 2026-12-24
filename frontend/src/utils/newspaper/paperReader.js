import { editionStories } from '../chronicleUi.js';

// Izdanje je isto za sve, a naslovna strana se prilagođava igraču samo u prikazu (REQ-SW-1455).
// Vijesti o odnosu sa drugom državom; zahtjevi za novac unutar konfederacije nemaju dosije odnosa.
const RELATION_STORY = /^diplo_(?!confederation_)/;

const warIdOf = (link) => (link.kind === 'war' ? link.id : link.kind === 'battle' ? link.warId : null);

function warsOf(story, subjects) {
  const ids = [...new Set((story.links ?? []).map(warIdOf).filter((id) => id !== null && id !== undefined))];
  return ids.map((id) => ({ id, ...subjects?.wars?.[id] }));
}

// Priča je o igraču ako pominje njegovu državu ili rat u kojem je ta država učestvovala.
function isReaderStory(story, ownsState, subjects) {
  return (story.links ?? []).some((link) => link.kind === 'state' && ownsState(link.id))
    || warsOf(story, subjects).some((war) => (war.stateIds ?? []).some(ownsState));
}

// Na naslovnu ide najvažnija priča o igraču, a prvobitna glavna vijest ostaje na istoj strani, prva ispod nje.
function personalizeEdition(edition, isOwnStory) {
  if (!edition?.lead || isOwnStory(edition.lead)) return edition;
  const own = editionStories(edition).filter(isOwnStory)
    .reduce((best, story) => (!best || (story.importance ?? 0) > (best.importance ?? 0) ? story : best), null);
  if (!own) return edition;
  const without = (stories) => (stories ?? []).filter((story) => story.key !== own.key);
  return {
    ...edition, lead: own, stories: [edition.lead, ...without(edition.stories)],
    briefs: without(edition.briefs), more: without(edition.more)
  };
}

// Jedna radnja ispod glavne priče, samo dok predmet još traje: pregovor, rat ili odnos sa drugom državom.
function resolveStoryAction({ story, subjects, ownsState, simulationId }) {
  if (!subjects) return null;
  const base = `/simulations/${simulationId}`;
  const war = warsOf(story, subjects).find((entry) => entry.isActive && (entry.activeStateIds ?? []).some(ownsState));
  if (war?.isNegotiated) return { label: 'Otvori pregovor', to: `${base}/wars/${war.id}?tab=negotiations` };
  if (war) return { label: 'Pogledaj rat', to: `${base}/wars/${war.id}` };
  const states = (story.links ?? []).filter((link) => link.kind === 'state');
  const other = states.find((link) => !ownsState(link.id) && subjects.stateIds.includes(Number(link.id)));
  const isRelation = subjects.isCurrent && RELATION_STORY.test(story.type) && states.some((link) => ownsState(link.id));
  return isRelation && other ? { label: 'Otvori odnose', to: `${base}/diplomacy?with=${other.id}` } : null;
}

export { isReaderStory, personalizeEdition, resolveStoryAction };
