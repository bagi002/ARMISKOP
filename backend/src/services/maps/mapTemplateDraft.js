import { MAP_GENERATOR_VERSION } from '../../../../shared/map/constants.js';
import { isScenarioEmpty, normalizeMapScenario, pruneMapScenario } from '../../../../shared/game/mapScenario.js';
import { geographyKm2, layoutKey, normalizeFixedGeography } from '../../../../shared/map/index.js';
import { normalizeMapLayoutPayload } from '../simulationMapPayload.js';
import { normalizeCreateSimulationStateDraft } from '../simulationStatePayload.js';
import { START_YEAR_MESSAGE, isValidStartYear } from '../../../../shared/game/index.js';

// Editor mapa (REQ-SW-585): tijelo iz editora -> sablon MapTemplate v1.
// Editor salje isto sto i stari carobnjak kreiranja (drzave + map { seed, anchors, cityNames, cityCells, decor }),
// a sablon nosi polozaj, gradove i celije gradova na svakoj teritoriji (kljuc rasporeda s0, s1m0 ...).
const MAX_PLAYERS = 8;
const DEFAULT_START_YEAR = 2026;

function badRequest(message) {
  return Object.assign(new Error(message), { statusCode: 400 });
}

function territoryLayout(layout, key) {
  return {
    ...(layout.anchors?.[key] ? { anchor: layout.anchors[key] } : {}),
    ...(layout.cityNames?.[key] ? { cities: layout.cityNames[key] } : {}),
    ...(layout.cityCells?.[key] ? { cityCells: layout.cityCells[key] } : {})
  };
}

function colorOf(value) {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value) ? value : undefined;
}

function buildTemplateState(raw, index, layout) {
  const state = normalizeCreateSimulationStateDraft(raw, index);
  const base = { key: layoutKey(index), name: state.name, type: state.type, startingBudgetEur: state.startingBudgetEur, color: colorOf(raw.color) };
  if (state.type !== 'confederation') {
    return { ...base, territoryKm2: state.territoryKm2, ...territoryLayout(layout, layoutKey(index)) };
  }
  return {
    ...base,
    territoryKm2: 0,
    memberStates: state.memberStates.map((member, memberIndex) => ({
      key: layoutKey(index, memberIndex),
      name: member.name,
      startingBudgetEur: member.startingBudgetEur,
      territoryKm2: member.territoryKm2,
      contributionPercent: member.contributionPercent ?? 0,
      color: colorOf(raw.memberStates?.[memberIndex]?.color),
      ...territoryLayout(layout, layoutKey(index, memberIndex))
    }))
  };
}

function resolveStartYear(value) {
  if (value === undefined || value === null || value === '') return DEFAULT_START_YEAR;
  const year = Number(value);
  if (!isValidStartYear(year)) throw badRequest(START_YEAR_MESSAGE);
  return year;
}

// Rucna geografija iz editora (REQ-SW-594): kljucevi celija moraju biti teritorije mape, a povrsina svake
// teritorije je broj njenih celija x 100 km² (server je racuna sam, pa se ne moze razici sa celijama).
function attachGeography(states, geography) {
  const territories = states.flatMap((state) => state.memberStates ?? [state]);
  let fixed;
  try {
    fixed = normalizeFixedGeography(geography, new Set(territories.map((territory) => territory.key)));
  } catch (error) {
    throw badRequest(error.message);
  }
  const km2 = geographyKm2(fixed);
  territories.forEach((territory) => { territory.territoryKm2 = km2.get(territory.key) ?? 0; });
  if (!territories.some((territory) => territory.territoryKm2 > 0)) throw badRequest('Bar jedna drzava mora imati celije na mapi.');
  return fixed;
}

// Scenario (REQ-SW-606) prelazi iz osnovne mape; stavke za drzave kojih vise nema otpadaju, ostatak se validira.
function attachScenario(states, rawScenario, layout) {
  const names = states.flatMap((state) => [state.name, ...(state.memberStates ?? []).map((member) => member.name)]);
  const planned = states.flatMap((state) => state.memberStates ?? [state]).flatMap((territory) => layout.cityNames?.[territory.key] ?? []);
  const cityNames = planned.length ? planned : null;
  const pruned = pruneMapScenario(rawScenario, names, cityNames);
  if (isScenarioEmpty(pruned)) return null;
  const memberNames = states.flatMap((state) => (state.memberStates ?? []).map((member) => member.name));
  const result = normalizeMapScenario(pruned, names, { memberNames, cityNames });
  if (result.error) throw badRequest(result.error);
  return result.scenario;
}

// Preporuceni broj igraca: 1 do broja drzava (najvise 8).
function buildTemplateFromEditor(payload, id) {
  if (!payload || typeof payload !== 'object') throw badRequest('Podaci mape su neispravni.');
  const name = String(payload.name ?? '').trim();
  if (!name) throw badRequest('Mapa mora imati ime.');
  if (name.length > 80) throw badRequest('Ime mape moze imati najvise 80 znakova.');
  const rawStates = Array.isArray(payload.states) ? payload.states : [];
  if (rawStates.length < 2) throw badRequest('Mapa mora imati najmanje dvije drzave.');
  const layout = normalizeMapLayoutPayload(payload.map);
  if (!layout) throw badRequest('Mapa jos nema raspored.');
  const states = rawStates.map((raw, index) => buildTemplateState(raw, index, layout));
  const geography = layout.geography ? attachGeography(states, layout.geography) : null;
  const scenario = attachScenario(states, payload.scenario, layout);
  return {
    id,
    name,
    description: String(payload.description ?? '').trim().slice(0, 400),
    suggestedStartYear: resolveStartYear(payload.suggestedStartYear),
    recommendedPlayers: { min: 1, max: Math.min(MAX_PLAYERS, states.length) },
    generatorVersion: MAP_GENERATOR_VERSION,
    seed: layout.seed,
    states,
    decor: layout.decor,
    ...(geography ? { geography } : {}),
    ...(scenario ? { scenario } : {})
  };
}

export { buildTemplateFromEditor };
