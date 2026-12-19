import { listNames, stateLink } from './chronicleFormat.js';

// Neutralna vijest o naoružavanju na području gdje djeluje vlada u egzilu; vladu ne pominje (REQ-SW-1161).
function areaName(p) {
  return listNames(p.hosts) || 'okupirane teritorije';
}

function areaPhrase(p) {
  if (!p.hosts.length) return 'okupiranih teritorija';
  return `${p.hosts.length > 1 ? 'država' : 'države'} ${listNames(p.hosts)}`;
}

function areaDetails(p) {
  return p.cities.length ? [`Područje: ${p.cities.join(', ')}`] : [];
}

function smugglingStory(p) {
  return {
    title: `Zabilježen šverc naoružanja: ${areaName(p)}`,
    body: `Na području ${areaPhrase(p)} zabilježen je šverc naoružanja. Porijeklo pošiljki i njihovi naručioci nisu poznati.`,
    details: areaDetails(p)
  };
}

function groupsStory(p) {
  return {
    title: `Primijećene naoružane grupe: ${areaName(p)}`,
    body: `Na području ${areaPhrase(p)} primijećene su naoružane grupe. Nije poznato ko stoji iza njih.`,
    details: areaDetails(p)
  };
}

const armedGroupsTemplates = {
  armed_groups_sighted: [
    (p) => (p.smuggling ? smugglingStory(p) : groupsStory(p)),
    (p) => (p.groups ? groupsStory(p) : smugglingStory(p))
  ]
};

function armedGroupsEventLinks(type, p) {
  return (p.hosts ?? []).flatMap(stateLink);
}

export { armedGroupsEventLinks, armedGroupsTemplates };
