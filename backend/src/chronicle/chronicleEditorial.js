// Pregled tema uz glavnu vijest (REQ-SW-280). Koristi samo javne članke izdanja.
const TOPICS = {
  war: 'vijesti s fronta',
  economy: 'promjene u privredi',
  industry: 'industriju i tržište naoružanja',
  politics: 'politička zbivanja',
  un: 'odluke u Ujedinjenim nacijama',
  record: 'nove rekorde'
};
const list = new Intl.ListFormat('sr-Latn');

function buildEditorial(lead, stories) {
  if (!lead) return null;
  const categories = new Set(stories.map((story) => story.category));
  categories.delete(lead.category);
  const topics = [...categories].map((category) => TOPICS[category]).filter(Boolean);
  return topics.length ? `U ovom broju pratimo i ${list.format(topics)}.` : null;
}

export { buildEditorial };
