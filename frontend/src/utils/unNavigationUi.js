const UN_SECTIONS = {
  overview: [],
  assembly: ['members', 'admission', 'timeline'],
  resolutions: ['votes', 'active', 'composer', 'archive'],
  compliance: [],
  treasury: ['inflows', 'loans', 'armies']
};

function resolveUnTab(value) {
  return Object.hasOwn(UN_SECTIONS, value) ? value : 'overview';
}

function resolveUnSection(tab, value, fallback) {
  return UN_SECTIONS[tab]?.includes(value) ? value : fallback;
}

function unNavigationSearch(current, tab, section) {
  const next = new URLSearchParams(current);
  if (tab === 'overview') next.delete('tab');
  else next.set('tab', tab);
  if (section) next.set('section', section);
  else next.delete('section');
  return next;
}

export { resolveUnSection, resolveUnTab, unNavigationSearch };
