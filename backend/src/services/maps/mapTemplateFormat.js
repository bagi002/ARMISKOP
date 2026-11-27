import { describeNationalityStartProblem } from '../../../../shared/game/scenarioNationalities.js';
import { normalizeMapScenario } from '../../../../shared/game/mapScenario.js';
import { MAP_GENERATOR_VERSION } from '../../../../shared/map/constants.js';
import { buildLayoutEntries, geographyKm2, layoutKey, normalizeFixedGeography } from '../../../../shared/map/index.js';
import { normalizeMapLayoutPayload } from '../simulationMapPayload.js';
import { normalizeCreateSimulationStateDraft } from '../simulationStatePayload.js';

// Format MapTemplate v1 (REQ-SW-578): mapa je scenarij - geografija (seed + polozaji), drzave, gradovi i budzeti.
// Kljucevi rasporeda su isti kao pri kreiranju partije: s0, s1, ... i s4m0 za clanice konfederacija.
const MAP_TEMPLATE_FORMAT = 1;

function stateDraft(state) {
  const draft = { name: state.name, type: state.type ?? 'standard', startingBudgetEur: state.startingBudgetEur, territoryKm2: state.territoryKm2 ?? 0, color: state.color };
  if (draft.type === 'confederation') {
    draft.memberStates = (state.memberStates ?? []).map((member) => ({
      name: member.name, startingBudgetEur: member.startingBudgetEur, territoryKm2: member.territoryKm2,
      contributionPercent: member.contributionPercent ?? 0, color: member.color
    }));
  }
  return draft;
}

// Teritorijalni nosioci sablona (drzave i clanice) sa kljucem rasporeda.
function listTemplateTerritories(template) {
  return (template.states ?? []).flatMap((state, stateIndex) => (state.type === 'confederation'
    ? (state.memberStates ?? []).map((member, memberIndex) => ({ ...member, key: layoutKey(stateIndex, memberIndex) }))
    : [{ ...state, key: layoutKey(stateIndex) }]));
}

function collectLayout(template) {
  const anchors = {};
  const cityNames = {};
  const cityCells = {};
  for (const territory of listTemplateTerritories(template)) {
    if (territory.anchor) anchors[territory.key] = territory.anchor;
    if (Array.isArray(territory.cities)) cityNames[territory.key] = territory.cities;
    if (Array.isArray(territory.cityCells)) cityCells[territory.key] = territory.cityCells;
  }
  return { seed: template.seed, anchors, cityNames, cityCells, decor: template.decor ?? null, geography: template.geography ?? null };
}

function pickNationalitySetup(scenario) {
  return { nationalities: scenario?.nationalities, stateNationalities: scenario?.stateNationalities, cities: scenario?.cities };
}

// Tijelo za createSimulationRecord; overrides: ime partije, godina, mod, igraci i ownershipByKey (REQ-SW-612).
function toCreationPayload(template, overrides = {}) {
  return {
    name: overrides.name ?? template.name,
    startYear: overrides.startYear ?? template.suggestedStartYear,
    ...(overrides.mode ? { mode: overrides.mode } : {}),
    ...(overrides.players ? { players: overrides.players } : {}),
    ...(overrides.ownershipByKey ? { ownershipByKey: overrides.ownershipByKey } : {}),
    states: (template.states ?? []).map((state, index) => ({ ...stateDraft(state), ...(overrides.stateExtras?.[index] ?? {}) })),
    map: collectLayout(template),
    nationalitySetup: pickNationalitySetup(template.scenario)
  };
}

// Gotova geografija (REQ-SW-594): svaka teritorija ima celije i povrsina je tacno broj celija x 100 km².
function validateTemplateGeography(template) {
  const territories = listTemplateTerritories(template);
  const fixed = normalizeFixedGeography(template.geography, new Set(territories.map((territory) => territory.key)));
  const km2 = geographyKm2(fixed);
  territories.forEach((territory) => {
    if (km2.get(territory.key) !== Number(territory.territoryKm2)) {
      throw new Error(`Povrsina teritorije "${territory.name}" (${territory.territoryKm2} km²) ne odgovara celijama mape (${km2.get(territory.key) ?? 0} km²).`);
    }
  });
}

// Imena svih drzava sablona: drzave i clanice konfederacija (kljuc scenarija, REQ-SW-606).
function listTemplateStateNames(template) {
  return (template.states ?? []).flatMap((state) => [state.name, ...(state.memberStates ?? []).map((member) => member.name)]);
}

// Clanice konfederacija sablona (kljucevi pravila konfederacije u scenariju, REQ-SW-611).
function listTemplateMemberNames(template) {
  return (template.states ?? []).flatMap((state) => (state.memberStates ?? []).map((member) => member.name));
}

// Imena gradova sablona (kljuc nacionalnosti grada); mapa bez spiska gradova dobija generisana imena.
function listTemplateCityNames(template) {
  const names = listTemplateTerritories(template).flatMap((territory) => territory.cities ?? []);
  return names.length ? names : null;
}

// Zasto mapa ne moze pokrenuti partiju (REQ-SW-641); prazan string = moze.
function describeTemplateStartProblem(template) {
  return describeNationalityStartProblem(template.scenario, listTemplateStateNames(template));
}

// Scenario (REQ-SW-606) je opcion; vraca normalizovan scenario ili baca gresku.
function resolveTemplateScenario(template) {
  const result = normalizeMapScenario(template.scenario, listTemplateStateNames(template), {
    memberNames: listTemplateMemberNames(template),
    cityNames: listTemplateCityNames(template),
    startYear: template.suggestedStartYear ?? null
  });
  if (result.error) throw new Error(result.error);
  return result.scenario;
}

// Validacija koristi postojeca pravila kreiranja (drzave + raspored); dodatno se provjerava samo omotac sablona.
function validateMapTemplate(template) {
  if (!template || typeof template !== 'object') throw new Error('Sablon mape je neispravan.');
  if (!/^[a-z0-9-]{2,60}$/.test(String(template.id ?? ''))) throw new Error('ID mape mora biti kratak (mala slova, brojevi, crtice).');
  if (!String(template.name ?? '').trim()) throw new Error('Mapa mora imati ime.');
  if (!Array.isArray(template.states) || template.states.length < 2) throw new Error('Mapa mora imati najmanje dvije drzave.');
  const players = template.recommendedPlayers ?? {};
  if (!(Number.isInteger(players.min) && Number.isInteger(players.max) && players.min >= 1 && players.max >= players.min)) {
    throw new Error('Preporuceni broj igraca mape je neispravan.');
  }
  template.states.forEach((state, index) => normalizeCreateSimulationStateDraft(stateDraft(state), index));
  normalizeMapLayoutPayload(collectLayout(template));
  if (template.geography) validateTemplateGeography(template);
  resolveTemplateScenario(template);
  return template;
}

function summarizeMapTemplate(template, source) {
  const territories = buildLayoutEntries(template.states.map(stateDraft));
  return {
    id: template.id,
    name: template.name,
    description: template.description ?? '',
    suggestedStartYear: template.suggestedStartYear ?? null,
    stateCount: template.states.length,
    territoryCount: territories.length,
    totalKm2: territories.reduce((sum, entry) => sum + entry.km2, 0),
    recommendedPlayers: template.recommendedPlayers,
    generatorVersion: template.generatorVersion,
    source,
    fixedGeography: Boolean(template.geography),
    hasScenario: Boolean(template.scenario),
    startProblem: describeTemplateStartProblem(template),
    outdated: template.generatorVersion !== MAP_GENERATOR_VERSION
  };
}

export {
  MAP_TEMPLATE_FORMAT,
  describeTemplateStartProblem,
  listTemplateStateNames,
  listTemplateTerritories,
  resolveTemplateScenario,
  summarizeMapTemplate,
  toCreationPayload,
  validateMapTemplate
};
