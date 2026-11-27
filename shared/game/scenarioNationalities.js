import { cleanName, fail } from './mapScenarioNames.js';

// Nacionalnosti scenarija (REQ-SW-641):
//   nationalities:      [{ id, name, color? }] - katalog; slika se u partiju i tokom igre se ne siri.
//   stateNationalities: { "<drzava>": id } - tacno jedna titularna nacionalnost (i konfederacija).
//   cities: { "<grad>": { nationalities?: { id: % }, birthNationalities?: { id: % }, population? } } - zivi / rodjeni;
//           grad ili polje bez unosa = 100% titularna vlasnika grada. population = istorijski broj stanovnika,
//           samo tezina pri raspodjeli stanovnistva drzave na gradove (REQ-SW-710).
const MAX_NATIONALITIES = 64;
const MAX_NATIONALITY_NAME = 60;
const PERCENT_TOLERANCE = 0.01;
const MAX_CITY_POPULATION = 50000000;
const KEY_PATTERN = /^[a-z0-9_-]{1,40}$/;
const COLOR_PATTERN = /^#[0-9a-fA-F]{6}$/;
const CITY_FIELDS = Object.freeze({ nationalities: 'sastav stanovnistva', birthNationalities: 'shema rodjenih' });

const isRecord = (value) => Boolean(value) && typeof value === 'object' && !Array.isArray(value);
const hasOwn = (record, key) => Object.prototype.hasOwnProperty.call(record, key);

function normalizeCatalog(raw) {
  if (raw === undefined || raw === null) return { catalog: [] };
  if (!Array.isArray(raw) || raw.length > MAX_NATIONALITIES) return fail(`Scenario: nacionalnosti su lista od najvise ${MAX_NATIONALITIES} stavki.`);
  const ids = new Set();
  const names = new Set();
  const catalog = [];
  for (const entry of raw) {
    const id = String(entry?.id ?? '').trim();
    const name = cleanName(entry?.name);
    if (!KEY_PATTERN.test(id) || ids.has(id)) return fail(`Scenario: kljuc nacionalnosti "${id}" je neispravan ili se ponavlja.`);
    if (!name || name.length > MAX_NATIONALITY_NAME) return fail(`Scenario: nacionalnost mora imati naziv do ${MAX_NATIONALITY_NAME} znakova.`);
    const nameKey = name.toLocaleLowerCase('sr');
    if (names.has(nameKey)) return fail(`Scenario: nacionalnost "${name}" se ponavlja.`);
    if (entry.color && !COLOR_PATTERN.test(entry.color)) return fail(`Scenario: boja nacionalnosti "${name}" mora biti #RRGGBB.`);
    ids.add(id);
    names.add(nameKey);
    catalog.push({ id, name, ...(entry.color ? { color: entry.color } : {}) });
  }
  return { catalog, ids };
}

function normalizeShares(raw, ids, label) {
  if (!isRecord(raw)) return fail(`Scenario: ${label} mora biti zapis nacionalnost -> procenat.`);
  const shares = {};
  let total = 0;
  for (const [id, value] of Object.entries(raw)) {
    if (!ids.has(id)) return fail(`Scenario: ${label} koristi nepoznatu nacionalnost "${id}".`);
    const percent = value === '' || value === null ? NaN : Number(value);
    if (!Number.isFinite(percent) || percent < 0 || percent > 100) return fail(`Scenario: ${label}: procenat mora biti 0-100.`);
    total += percent;
    if (percent > 0) shares[id] = percent;
  }
  if (Math.abs(total - 100) > PERCENT_TOLERANCE) return fail(`Scenario: ${label} mora imati zbir 100% (sada ${Math.round(total * 100) / 100}%).`);
  return { shares };
}

function normalizeStates(raw, ids, knownStates) {
  if (!isRecord(raw)) return fail('Scenario: titularne nacionalnosti su zapis drzava -> nacionalnost.');
  for (const [state, id] of Object.entries(raw)) {
    if (!knownStates.has(state)) return fail(`Scenario: drzava "${state}" ne postoji na mapi.`);
    if (!ids.has(id)) return fail(`Scenario: drzava "${state}" ima nepoznatu nacionalnost "${id}".`);
  }
  return { states: { ...raw } };
}

function normalizeCities(raw, ids, knownCities) {
  if (!isRecord(raw)) return fail('Scenario: gradovi nacionalnosti su zapis po imenu grada.');
  const cities = {};
  for (const [city, setup] of Object.entries(raw)) {
    if (!isRecord(setup) || (knownCities && !knownCities.has(city))) return fail(`Scenario: grad "${city}" ne postoji na mapi ili mu je unos neispravan.`);
    const next = {};
    for (const [field, label] of Object.entries(CITY_FIELDS)) {
      if (setup[field] === undefined) continue;
      const result = normalizeShares(setup[field], ids, `${label} grada "${city}"`);
      if (result.error) return result;
      next[field] = result.shares;
    }
    if (setup.population !== undefined && setup.population !== null && setup.population !== '') {
      const population = Number(setup.population);
      if (!Number.isInteger(population) || population < 1 || population > MAX_CITY_POPULATION) {
        return fail(`Scenario: broj stanovnika grada "${city}" mora biti cijeli broj 1-${MAX_CITY_POPULATION}.`);
      }
      next.population = population;
    }
    if (Object.keys(next).length) cities[city] = next;
  }
  return { cities };
}

// Bez kataloga vraca prazan zapis: mapa se moze citati i uredjivati, ali ne i pokrenuti.
function normalizeScenarioNationalities(raw, stateNames, cityNames = null) {
  const catalog = normalizeCatalog(raw?.nationalities);
  if (catalog.error) return catalog;
  const ids = catalog.ids ?? new Set();
  const states = normalizeStates(raw?.stateNationalities ?? {}, ids, new Set(stateNames));
  if (states.error) return states;
  const cities = normalizeCities(raw?.cities ?? {}, ids, cityNames ? new Set(cityNames) : null);
  if (cities.error) return cities;
  if (!catalog.catalog.length) return { fields: {} };
  return {
    fields: {
      nationalities: catalog.catalog,
      stateNationalities: states.states,
      ...(Object.keys(cities.cities).length ? { cities: cities.cities } : {})
    }
  };
}

// Prva prepreka za pocetak partije ili prazan string. Nema tihe zamjene nacionalnosti drzavom.
function describeNationalityStartProblem(scenario, stateNames) {
  const catalog = scenario?.nationalities;
  if (!Array.isArray(catalog) || !catalog.length) {
    return 'Scenario nema nacionalnosti, pa partija ne moze poceti. Dodaj ih u editoru mape (korak Nacionalnosti).';
  }
  const ids = new Set(catalog.map((entry) => entry.id));
  const titular = scenario.stateNationalities ?? {};
  const missing = stateNames.filter((name) => !hasOwn(titular, name) || !ids.has(titular[name]));
  return missing.length ? `Drzave bez titularne nacionalnosti: ${missing.join(', ')}. Izaberi je u editoru mape (korak Nacionalnosti).` : '';
}

function pruneScenarioNationalities(raw, stateNames, cityNames = null) {
  const known = new Set(stateNames);
  const cities = cityNames ? new Set(cityNames) : null;
  const pruned = {};
  if (Array.isArray(raw?.nationalities) && raw.nationalities.length) pruned.nationalities = raw.nationalities;
  const states = Object.entries(raw?.stateNationalities ?? {}).filter(([name, id]) => known.has(name) && id);
  if (states.length) pruned.stateNationalities = Object.fromEntries(states);
  const kept = Object.entries(raw?.cities ?? {}).filter(([name]) => !cities || cities.has(name));
  if (kept.length) pruned.cities = Object.fromEntries(kept);
  return pruned;
}

export {
  CITY_FIELDS,
  MAX_NATIONALITIES,
  MAX_NATIONALITY_NAME,
  PERCENT_TOLERANCE,
  describeNationalityStartProblem,
  normalizeScenarioNationalities,
  pruneScenarioNationalities
};
