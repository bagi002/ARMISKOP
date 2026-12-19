import { layoutKey } from './mapEngine.js';
import { applyCreationColors } from './simulationCreationMapUi.js';
import { resolveCityCellsForSubmit, resolveCityNamesForSubmit } from './simulationCreationCitiesUi.js';
import { createEmptyGeneratedMemberDraft } from './generatedConfederationMembersUi.js';
import { ensureTrailingCreationStateDraft } from './simulationCreationUi.js';

// Editor mapa (REQ-SW-585): nacrt mape <-> sablon MapTemplate v1 i koraci editora.
const MAP_EDITOR_STEPS = Object.freeze([
  { key: 'states', label: 'Države', hint: 'Imena, budžeti i teritorije; država može biti konfederacija.' },
  { key: 'layout', label: 'Raspored', hint: 'Prevlači države i biraj boje; u ručnoj geografiji četkom crtaš granice, kopno i more.' },
  { key: 'cities', label: 'Gradovi', hint: 'Imena gradova i njihov položaj na mapi.' },
  { key: 'decor', label: 'Dekor', hint: 'Rijeke, jezera, šume i putevi; samo izgled.' },
  { key: 'nationalities', label: 'Nacionalnosti', hint: 'Katalog nacija, titularna nacija svake države, sastav i udio rođenih po gradu; bez toga partija ne može početi.' },
  { key: 'scenario', label: 'Scenario', hint: 'Početne vojske (imena i udio budžeta) i doprinosi članica kao procenat bruto prihoda poteza.' },
  { key: 'preview', label: 'Pregled', hint: 'Provjeri mapu prije čuvanja.' }
]);

const text = (value) => (value === undefined || value === null ? '' : String(value));

function memberDraft(member) {
  return {
    name: text(member.name),
    startingBudgetEur: text(member.startingBudgetEur),
    territoryKm2: text(member.territoryKm2),
    contributionPercent: text(member.contributionPercent ?? 0)
  };
}

function stateDraft(state) {
  const isConfederation = state.type === 'confederation';
  return {
    name: text(state.name),
    type: isConfederation ? 'confederation' : 'standard',
    startingBudgetEur: text(state.startingBudgetEur),
    territoryKm2: isConfederation ? '' : text(state.territoryKm2),
    memberStates: isConfederation
      ? [...(state.memberStates ?? []).map(memberDraft), createEmptyGeneratedMemberDraft()]
      : [createEmptyGeneratedMemberDraft()]
  };
}

// Teritorije sablona (drzave i clanice) sa kljucem rasporeda, kao na backendu.
function listTerritories(template) {
  return (template.states ?? []).flatMap((state, index) => (state.type === 'confederation'
    ? (state.memberStates ?? []).map((member, memberIndex) => ({ ...member, key: layoutKey(index, memberIndex) }))
    : [{ ...state, key: layoutKey(index) }]));
}

function emptyMapDraft() {
  return { name: '', description: '', startYear: '2026', states: ensureTrailingCreationStateDraft([]), colors: {}, seed: null, anchors: {}, cityNames: {}, cityCells: {}, decor: null, geography: null, scenario: null };
}

// Sablon (ugradjen ili moj) -> pocetno stanje editora.
function templateToDraft(template) {
  if (!template) return emptyMapDraft();
  const colors = {};
  (template.states ?? []).forEach((state, index) => {
    if (state.color) colors[layoutKey(index)] = state.color;
    (state.memberStates ?? []).forEach((member, memberIndex) => {
      if (member.color) colors[layoutKey(index, memberIndex)] = member.color;
    });
  });
  const anchors = {};
  const cityNames = {};
  const cityCells = {};
  for (const territory of listTerritories(template)) {
    if (territory.anchor) anchors[territory.key] = territory.anchor;
    if (Array.isArray(territory.cities)) cityNames[territory.key] = territory.cities;
    if (Array.isArray(territory.cityCells)) cityCells[territory.key] = territory.cityCells;
  }
  return {
    name: text(template.name),
    description: text(template.description),
    startYear: text(template.suggestedStartYear ?? 2026),
    states: ensureTrailingCreationStateDraft((template.states ?? []).map(stateDraft)),
    colors,
    seed: template.seed ?? null,
    anchors,
    cityNames,
    cityCells,
    decor: template.decor ?? null,
    // Rucna geografija (REQ-SW-594) ide u editor kakva jeste; povrsine se racunaju iz celija.
    geography: template.geography ?? null,
    // Scenario mape (REQ-SW-606) se cuva uz mapu; uredjuje se u koraku Scenario (task 12).
    scenario: template.scenario ?? null
  };
}

// Tijelo za POST/PUT /api/maps: isto sto i kreiranje partije salje za drzave i mapu.
function buildMapSavePayload({ name, description, startYear, statesForSubmit, colors, seed, anchors, cityPlans, cityMarkers, decor, geography = null, scenario = null }) {
  return {
    name: name.trim(),
    description: description.trim(),
    suggestedStartYear: startYear,
    states: applyCreationColors(statesForSubmit, colors),
    map: {
      seed,
      anchors,
      cityNames: resolveCityNamesForSubmit(cityPlans),
      cityCells: resolveCityCellsForSubmit(cityMarkers),
      decor,
      ...(geography ? { geography } : {})
    },
    ...(scenario ? { scenario } : {})
  };
}

// Prva prepreka za čuvanje ili za prelazak na raspored i mjesto gdje se ispravlja (REQ-SW-1061);
// prazna poruka znači da je sve u redu.
function resolveDraftObstacle({ name, statesForSubmit, detailsComplete, hasTerritory, duplicateCityName, mapReady, forStep = 'save' }) {
  if (statesForSubmit.length < 2) return { message: 'Mapa mora imati najmanje dvije države.', target: 'states' };
  if (!detailsComplete) return { message: 'Popuni ime, budžet i teritoriju svake države (i članica konfederacija).', target: 'states' };
  if (!hasTerritory) return { message: 'Bar jedna država mora imati teritoriju.', target: 'states' };
  if (forStep === 'layout') return { message: '', target: null };
  if (duplicateCityName) return { message: `Dva grada ne mogu imati isto ime („${duplicateCityName}“).`, target: 'cities' };
  if (!mapReady) return { message: 'Raspored mape se još računa.', target: null };
  if (!name.trim()) return { message: 'Mapa mora imati ime.', target: 'name' };
  return { message: '', target: null };
}

function describeDraftProblem(facts) {
  return resolveDraftObstacle(facts).message;
}

// Potpis onoga što je igrač unio (REQ-SW-1201). Izvedeni podaci (gradovi po ćelijama, dopunjeni položaji) se izostavljaju:
// stižu tek kad se raspored izračuna, pa bi netaknuta mapa izgledala izmijenjeno, a rana izmjena kao sačuvana.
function buildDraftSignature({ name, description, startYear, draftStates, layout, cityNames, cityCells, decor, scenario, cityNationalities }) {
  const { seed, anchors, autoAnchors = {}, autoLayoutRuns = 0, colors, geography = null } = layout;
  const placed = Object.entries(anchors)
    .filter(([key, point]) => autoAnchors[key]?.x !== point.x || autoAnchors[key]?.y !== point.y)
    .sort(([left], [right]) => (left < right ? -1 : 1));
  return JSON.stringify([
    name.trim(), description.trim(), startYear, applyCreationColors(draftStates, colors), seed, placed, autoLayoutRuns, geography,
    cityNames, cityCells, decor, scenario, cityNationalities
  ]);
}

// Ime nove mape napravljene na osnovu postojece (original ostaje netaknut).
function deriveMapName(name) {
  return `${String(name ?? '').trim()} (izmjena)`.trim().slice(0, 80);
}

export { MAP_EDITOR_STEPS, buildDraftSignature, deriveMapName, buildMapSavePayload, describeDraftProblem, emptyMapDraft, resolveDraftObstacle, templateToDraft };
