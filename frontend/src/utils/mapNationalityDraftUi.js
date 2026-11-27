import { paletteColor } from './statisticsUi.js';
import { MAX_NATIONALITIES, normalizeScenarioNationalities } from '../../../shared/game/scenarioNationalities.js';
import { listScenarioStateNames } from './mapScenarioDraftUi.js';

// Korak Nacionalnosti editora (REQ-SW-644). U nacrtu je grad vezan za mjesto u spisku ("s1m0:2"), da unos
// prezivi preimenovanje grada; pri cuvanju se vraca na ime, kako ga cuva scenario.
const citySlot = (key, index) => `${key}:${index}`;

function citiesToSlots(scenario, cityNames) {
  const cities = scenario?.cities ?? {};
  const slots = {};
  Object.entries(cityNames ?? {}).forEach(([key, names]) => names.forEach((name, index) => {
    if (cities[name]) slots[citySlot(key, index)] = cities[name];
  }));
  return slots;
}

function slotsToCities(slots, plans) {
  const cities = {};
  plans.forEach((plan) => plan.cities.forEach((city) => {
    const setup = slots[citySlot(plan.key, city.index)];
    if (setup && Object.keys(setup).length) cities[city.name] = setup;
  }));
  return cities;
}

function nextNationalityId(catalog) {
  const used = new Set(catalog.map((entry) => entry.id));
  let number = catalog.length + 1;
  while (used.has(`n${number}`)) number += 1;
  return `n${number}`;
}

function addNationality(scenario, name = '') {
  const catalog = scenario.nationalities ?? [];
  if (catalog.length >= MAX_NATIONALITIES) return scenario;
  return { ...scenario, nationalities: [...catalog, { id: nextNationalityId(catalog), name, color: paletteColor(catalog.length) }] };
}

function changeNationality(scenario, id, field, value) {
  return { ...scenario, nationalities: scenario.nationalities.map((entry) => (entry.id === id ? { ...entry, [field]: value } : entry)) };
}

function removeNationality(scenario, id) {
  return {
    ...scenario,
    nationalities: scenario.nationalities.filter((entry) => entry.id !== id),
    stateNationalities: Object.fromEntries(Object.entries(scenario.stateNationalities ?? {}).filter(([, value]) => value !== id))
  };
}

function isNationalityUsed(slots, id) {
  return Object.values(slots).some((setup) => Object.values(setup).some((shares) => typeof shares === 'object' && Object.hasOwn(shares, id)));
}

function setTitular(scenario, stateName, id) {
  const next = { ...(scenario.stateNationalities ?? {}) };
  if (id) next[stateName] = id;
  else delete next[stateName];
  return { ...scenario, stateNationalities: next };
}

// Samo na izricit klik: drzava bez titularne dobija nacionalnost svog imena.
function fillMissingTitular(scenario, statesForSubmit) {
  return listScenarioStateNames(statesForSubmit).reduce((next, name) => {
    if (next.stateNationalities?.[name]) return next;
    const existing = next.nationalities?.find((entry) => entry.name === name);
    const withEntry = existing ? next : addNationality(next, name);
    const entry = existing ?? withEntry.nationalities.find((item) => item.name === name);
    return entry ? setTitular(withEntry, name, entry.id) : next;
  }, scenario);
}

function setCityShares(slots, slot, field, shares) {
  const setup = { ...(slots[slot] ?? {}) };
  if (shares) setup[field] = shares;
  else delete setup[field];
  const next = { ...slots, [slot]: setup };
  if (!Object.keys(setup).length) delete next[slot];
  return next;
}

// Istorijski broj stanovnika grada (REQ-SW-710): prazno ili 0 brise tezinu.
function setCityPopulation(slots, slot, value) {
  const population = Math.floor(Number(value));
  const setup = { ...(slots[slot] ?? {}) };
  if (Number.isFinite(population) && population > 0) setup.population = population;
  else delete setup.population;
  const next = { ...slots, [slot]: setup };
  if (!Object.keys(setup).length) delete next[slot];
  return next;
}

// Tezine gradova po kljucu rasporeda iz slotova ("s1m0:2" -> weights.s1m0[2]).
function slotsToCityWeights(slots) {
  const weights = {};
  Object.entries(slots).forEach(([slot, setup]) => {
    if (!(setup?.population > 0)) return;
    const at = slot.lastIndexOf(':');
    const key = slot.slice(0, at);
    weights[key] = weights[key] ?? [];
    weights[key][Number(slot.slice(at + 1))] = setup.population;
  });
  return weights;
}

// Greska unosa koja sprecava cuvanje (zbir, prazan naziv); nedostajuce titularne sprecavaju samo pocetak partije.
function describeNationalityDraftProblem(scenario, statesForSubmit) {
  return normalizeScenarioNationalities(scenario, listScenarioStateNames(statesForSubmit)).error ?? '';
}

export {
  addNationality,
  changeNationality,
  citiesToSlots,
  citySlot,
  describeNationalityDraftProblem,
  fillMissingTitular,
  isNationalityUsed,
  removeNationality,
  setCityPopulation,
  setCityShares,
  setTitular,
  slotsToCityWeights,
  slotsToCities
};
