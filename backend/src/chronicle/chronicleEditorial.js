// Uvodnik: jedna recenica o glavnoj temi poteza (REQ-SW-280).
const TOPICS = {
  war: { one: 'Ovaj potez obelezio je rat', many: 'Ovaj potez obelezili su ratovi' },
  economy: { one: 'Ekonomija je u centru paznje', many: 'Ekonomske vesti dominiraju potezom' },
  industry: { one: 'Industrija naoruzanja je u centru paznje', many: 'Industrija naoruzanja je u punom zamahu' },
  politics: { one: 'Politika je u prvom planu', many: 'Politicka scena se ubrzano menja' },
  un: { one: 'UN je u prvom planu', many: 'Ujedinjene nacije su vrlo aktivne' },
  record: { one: 'Pada novi rekord', many: 'Potez je pun novih rekorda' }
};

const CATEGORY_GROUP = { un: 'politics' };
const GROUP_LABELS = { war: 'ratovi', economy: 'ekonomija', industry: 'industrija', politics: 'politika i UN', record: 'rekordi' };

function countByGroup(stories) {
  const counts = new Map();
  stories.forEach((story) => {
    const group = CATEGORY_GROUP[story.category] ?? story.category;
    counts.set(group, (counts.get(group) ?? 0) + 1);
  });
  return counts;
}

function buildEditorial(lead, stories) {
  if (!lead) return null;
  const counts = countByGroup([lead, ...stories]);
  const [topGroup, topCount] = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0];
  const topic = TOPICS[topGroup] ?? TOPICS[lead.category];
  if (!topic) return null;
  const tone = topCount > 2 ? topic.many : topic.one;
  const others = [...counts.keys()].filter((group) => group !== topGroup).map((group) => GROUP_LABELS[group]).filter(Boolean);
  const tail = others.length ? ` Na ostalim stranama: ${others.join(', ')}.` : '';
  return `${tone}: "${lead.title}".${tail}`;
}

export { buildEditorial };
