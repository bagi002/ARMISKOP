import { layoutKey } from './mapEngine.js';
import { applyCreationColors } from './simulationCreationMapUi.js';
import { resolveCityCellsForSubmit, resolveCityNamesForSubmit } from './simulationCreationCitiesUi.js';
import { createEmptyGeneratedMemberDraft } from './generatedConfederationMembersUi.js';
import { ensureTrailingCreationStateDraft, isCreationStateDraftMeaningful } from './simulationCreationUi.js';

// Editor mapa (REQ-SW-585): nacrt mape <-> sablon MapTemplate v1 i koraci editora.
const MAP_EDITOR_STEPS = Object.freeze([
  { key: 'states', label: 'Drzave', hint: 'Imena, budzeti i teritorije; drzava moze biti konfederacija.' },
  { key: 'layout', label: 'Raspored', hint: 'Prevlaci drzave i biraj boje; u rucnoj geografiji cetkom crtas granice, kopno i more.' },
  { key: 'cities', label: 'Gradovi', hint: 'Imena gradova i njihov polozaj na mapi.' },
  { key: 'decor', label: 'Dekor', hint: 'Rijeke, jezera, sume i putevi; samo izgled.' },
  { key: 'nationalities', label: 'Nacionalnosti', hint: 'Katalog nacija, titularna svake drzave, sastav i udio rodjenih po gradu; bez toga partija ne moze poceti.' },
  { key: 'scenario', label: 'Scenario', hint: 'Pocetne vojske (imena i udio budzeta) i doprinosi clanica kao procenat bruto prihoda poteza.' },
  { key: 'preview', label: 'Pregled', hint: 'Provjeri mapu prije cuvanja.' }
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

// Prva prepreka za cuvanje ili za prelazak na raspored; prazan string znaci da je sve u redu.
function describeDraftProblem({ name, statesForSubmit, detailsComplete, hasTerritory, duplicateCityName, mapReady, forStep = 'save' }) {
  if (statesForSubmit.length < 2) return 'Mapa mora imati najmanje dvije drzave.';
  if (!detailsComplete) return 'Popuni ime, budzet i teritoriju svake drzave (i clanica konfederacija).';
  if (!hasTerritory) return 'Bar jedna drzava mora imati teritoriju.';
  if (forStep === 'layout') return '';
  if (duplicateCityName) return `Dva grada ne mogu imati isto ime ("${duplicateCityName}").`;
  if (!mapReady) return 'Raspored mape se jos racuna.';
  if (!name.trim()) return 'Mapa mora imati ime.';
  return '';
}

// Nesacuvane izmjene: nova mapa cim ima ime ili drzavu, postojeca kada se potpis razlikuje od sacuvanog.
function isDraftDirty({ signature, baseline, name, states }) {
  if (baseline !== null) return signature !== baseline;
  return name.trim() !== '' || states.some(isCreationStateDraftMeaningful);
}

// Ime nove mape napravljene na osnovu postojece (original ostaje netaknut).
function deriveMapName(name) {
  return `${String(name ?? '').trim()} (izmjena)`.trim().slice(0, 80);
}

export { MAP_EDITOR_STEPS, deriveMapName, buildMapSavePayload, describeDraftProblem, emptyMapDraft, isDraftDirty, templateToDraft };
