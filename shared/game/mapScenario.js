import { normalizeScenarioNationalities, pruneScenarioNationalities } from './scenarioNationalities.js';
import { normalizeScenarioConfederationRules } from './mapScenarioConfederation.js';
import { normalizeScenarioStateGoals, pruneScenarioStateGoals } from './mapScenarioStateGoals.js';
import { normalizeScenarioNameSchedules, pruneScenarioNameSchedules } from './mapScenarioNameSchedule.js';
import { normalizeScenarioColorSchedules, pruneScenarioColorSchedules } from './mapScenarioColorSchedule.js';
import { normalizeScenarioMemberFormations, pruneScenarioMemberFormations } from './mapScenarioMemberFormations.js';
import { RELATION_MAX, RELATION_MIN, normalizeTreatyTerms } from '../diplomacy/index.js';
import {
  DEFAULT_EQUAL_STARTING_INFRASTRUCTURE,
  MAX_SCENARIO_ARMY_NAME,
  MAX_SCENARIO_ARMY_NAMES_PER_STATE,
  STARTING_INFRASTRUCTURE_MAX,
  STARTING_INFRASTRUCTURE_MIN,
  cleanName,
  fail,
  normalizeArmyNames,
  normalizeStartingInfrastructure
} from './mapScenarioNames.js';
import { PERSONNEL_LIMITS, isUnitType } from '../weapons/unitFormationPolicy.js';

// Scenario mape (REQ-SW-606, REQ-SW-608): pocetni uslovi partije uz geografiju. Kljuc je ime drzave.
//   armies:    { "<drzava>": [{ name, budgetSharePercent?, personnel?, unitType? }] } - [] = bez vojske; van liste = podrazumijevana.
//   armyNames: { "<drzava>": ["1. armija", ...] } - samo imena za kasnije; ne prave se vojske pri startu.
//   startingInfrastructure: cijeli broj - svi gradovi dobijaju isti nivo (jednak start).
//   relations / treaties: pocetna diplomatija.
//   unMembers: ["Drzava", ...] - pocetne clanice UN (REQ-SW-640 / REQ-SW-646).
//   nationalities / stateNationalities / cities: nacionalnosti (REQ-SW-641, scenarioNationalities.js).
//   stateGoals: { "<drzava>": [{ kind, priority, params }] | { goals, goalSchedule } } - AI ciljevi (REQ-SW-686 / REQ-SW-704).
//   nameSchedule: { "<drzava>": [{ fromYear?, event?, name, armyName?, note? }] } - istorijska imena (REQ-SW-709).
//   colorSchedule: { "<drzava>": [{ fromYear?, event?, color, note? }] } - promjena boje na mapi (REQ-SW-743).
//   memberFormations: { "<drzava>": [{ name, minSoldierLimit }] } - dodatne formacije clanice KF (REQ-SW-751).
const MAX_SCENARIO_ARMIES_PER_STATE = 12;

function normalizeUnMembers(raw, knownNames) {
  if (raw === undefined || raw === null) return { unMembers: [] };
  if (!Array.isArray(raw)) return fail('Početne članice UN u scenariju moraju biti lista imena.');
  const seen = new Set();
  const unMembers = [];
  for (const entry of raw) {
    const name = cleanName(entry);
    if (!knownNames.has(name)) return fail(`Scenario: UN članica "${name || '?'}" ne postoji na mapi.`);
    const key = name.toLocaleLowerCase('sr');
    if (seen.has(key)) return fail(`Scenario: UN članica "${name}" je zadata dvaput.`);
    seen.add(key);
    unMembers.push(name);
  }
  return { unMembers };
}

function normalizeArmies(raw, knownNames) {
  if (raw === undefined || raw === null) return { armies: {} };
  if (typeof raw !== 'object' || Array.isArray(raw)) return fail('Vojske scenarija moraju biti zapis po imenu države.');
  const armies = {};
  const usedNames = new Set();
  for (const [stateName, list] of Object.entries(raw)) {
    if (!knownNames.has(stateName)) return fail(`Scenario: država "${stateName}" ne postoji na mapi.`);
    if (!Array.isArray(list)) return fail(`Scenario: vojske države "${stateName}" moraju biti lista.`);
    if (list.length > MAX_SCENARIO_ARMIES_PER_STATE) return fail(`Scenario: država "${stateName}" može imati najviše ${MAX_SCENARIO_ARMIES_PER_STATE} vojski.`);
    let shareSum = 0;
    armies[stateName] = [];
    for (const entry of list) {
      const name = cleanName(entry?.name);
      if (!name || name.length > MAX_SCENARIO_ARMY_NAME) return fail(`Scenario: vojska države "${stateName}" mora imati ime do ${MAX_SCENARIO_ARMY_NAME} znakova.`);
      const key = name.toLocaleLowerCase('sr');
      if (usedNames.has(key)) return fail(`Scenario: ime vojske "${name}" se ponavlja.`);
      usedNames.add(key);
      const army = { name };
      if (entry.budgetSharePercent !== undefined && entry.budgetSharePercent !== null) {
        const share = Number(entry.budgetSharePercent);
        if (!Number.isInteger(share) || share < 0 || share > 100) return fail(`Scenario: udio budžeta vojske "${name}" je cijeli broj 0-100.`);
        shareSum += share;
        army.budgetSharePercent = share;
      }
      if (entry.personnel !== undefined && entry.personnel !== null) {
        const personnel = Number(entry.personnel);
        if (!Number.isInteger(personnel) || personnel < PERSONNEL_LIMITS.min || personnel > PERSONNEL_LIMITS.max) {
          return fail(`Scenario: ljudstvo vojske "${name}" je cijeli broj ${PERSONNEL_LIMITS.min}-${PERSONNEL_LIMITS.max}.`);
        }
        army.personnel = personnel;
        const unitType = entry.unitType === undefined || entry.unitType === null ? 'infantry' : entry.unitType;
        if (!isUnitType(unitType)) return fail(`Scenario: tip jedinice vojske "${name}" nije poznat.`);
        army.unitType = unitType;
      } else if (entry.unitType !== undefined && entry.unitType !== null) {
        return fail(`Scenario: tip jedinice vojske "${name}" traži i ljudstvo (personnel).`);
      }
      armies[stateName].push(army);
    }
    if (shareSum > 100) return fail(`Scenario: udjeli budžeta vojski države "${stateName}" zajedno prelaze 100%.`);
  }
  return { armies };
}

function pairKey(a, b) {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

function readPair(entry, knownNames, label) {
  const a = cleanName(entry?.a);
  const b = cleanName(entry?.b);
  if (!knownNames.has(a) || !knownNames.has(b)) return fail(`Scenario: ${label} povezuje državu koja ne postoji na mapi (${a || '?'} - ${b || '?'}).`);
  if (a === b) return fail(`Scenario: ${label} mora povezati dvije različite države (${a}).`);
  return { a, b };
}

function normalizeRelations(raw, knownNames) {
  if (raw === undefined || raw === null) return { relations: [] };
  if (!Array.isArray(raw)) return fail('Odnosi scenarija moraju biti lista.');
  const seen = new Set();
  const relations = [];
  for (const entry of raw) {
    const pair = readPair(entry, knownNames, 'odnos');
    if (pair.error) return pair;
    const value = Number(entry.value);
    if (!Number.isFinite(value) || value < RELATION_MIN || value > RELATION_MAX) return fail(`Scenario: odnos ${pair.a} - ${pair.b} mora biti od ${RELATION_MIN} do ${RELATION_MAX}.`);
    const key = pairKey(pair.a, pair.b);
    if (seen.has(key)) return fail(`Scenario: odnos ${pair.a} - ${pair.b} je zadat dvaput.`);
    seen.add(key);
    relations.push({ ...pair, value: Math.round(value) });
  }
  return { relations };
}

function normalizeTreaties(raw, knownNames) {
  if (raw === undefined || raw === null) return { treaties: [] };
  if (!Array.isArray(raw)) return fail('Sporazumi scenarija moraju biti lista.');
  const seen = new Set();
  const treaties = [];
  for (const entry of raw) {
    const pair = readPair(entry, knownNames, 'sporazum');
    if (pair.error) return pair;
    const terms = normalizeTreatyTerms(entry.kind, entry.terms ?? {});
    if (terms.error) return fail(`Scenario: sporazum ${pair.a} - ${pair.b}: ${terms.error}`);
    const key = `${entry.kind}:${pairKey(pair.a, pair.b)}`;
    if (seen.has(key)) return fail(`Scenario: isti sporazum ${pair.a} - ${pair.b} je zadat dvaput.`);
    seen.add(key);
    treaties.push({ kind: entry.kind, ...pair, terms: terms.terms });
  }
  return { treaties };
}

function emptyMapScenario() {
  return { armies: {}, armyNames: {}, relations: [], treaties: [] };
}

// memberNames (REQ-SW-611): clanice konfederacija, kljucevi za pravila konfederacije.
function normalizeMapScenario(raw, stateNames, { memberNames = [], cityNames = null, startYear = null } = {}) {
  if (raw === undefined || raw === null) return { scenario: emptyMapScenario() };
  if (typeof raw !== 'object' || Array.isArray(raw)) return fail('Scenario mape je neispravan.');
  const knownNames = new Set(stateNames);
  const armies = normalizeArmies(raw.armies, knownNames);
  if (armies.error) return armies;
  const armyNames = normalizeArmyNames(raw.armyNames, knownNames);
  if (armyNames.error) return armyNames;
  const infrastructure = normalizeStartingInfrastructure(raw.startingInfrastructure);
  if (infrastructure.error) return infrastructure;
  const relations = normalizeRelations(raw.relations, knownNames);
  if (relations.error) return relations;
  const treaties = normalizeTreaties(raw.treaties, knownNames);
  if (treaties.error) return treaties;
  const rules = normalizeScenarioConfederationRules(raw.confederationRules, memberNames, armies.armies);
  if (rules.error) return rules;
  const unMembers = normalizeUnMembers(raw.unMembers, knownNames);
  if (unMembers.error) return unMembers;
  const national = normalizeScenarioNationalities(raw, stateNames, cityNames);
  if (national.error) return national;
  const cityNameSet = cityNames instanceof Set ? cityNames : (Array.isArray(cityNames) ? new Set(cityNames) : null);
  const goals = normalizeScenarioStateGoals(raw.stateGoals, knownNames, cityNameSet, startYear);
  if (goals.error) return goals;
  const names = normalizeScenarioNameSchedules(raw.nameSchedule, knownNames);
  if (names.error) return names;
  const colors = normalizeScenarioColorSchedules(raw.colorSchedule, knownNames);
  if (colors.error) return colors;
  const formations = normalizeScenarioMemberFormations(raw.memberFormations, knownNames);
  if (formations.error) return formations;
  const scenario = {
    ...national.fields,
    armies: armies.armies,
    armyNames: armyNames.armyNames,
    relations: relations.relations,
    treaties: treaties.treaties,
    unMembers: unMembers.unMembers
  };
  if (infrastructure.startingInfrastructure !== null) scenario.startingInfrastructure = infrastructure.startingInfrastructure;
  if (Object.keys(rules.confederationRules).length) scenario.confederationRules = rules.confederationRules;
  if (Object.keys(goals.stateGoals).length) scenario.stateGoals = goals.stateGoals;
  if (Object.keys(names.nameSchedule).length) scenario.nameSchedule = names.nameSchedule;
  if (Object.keys(colors.colorSchedule).length) scenario.colorSchedule = colors.colorSchedule;
  if (Object.keys(formations.memberFormations).length) scenario.memberFormations = formations.memberFormations;
  return { scenario };
}

function pruneMapScenario(raw, stateNames, cityNames = null) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const known = new Set(stateNames);
  const bothKnown = (entry) => known.has(cleanName(entry?.a)) && known.has(cleanName(entry?.b));
  const pruned = {
    ...pruneScenarioNationalities(raw, stateNames, cityNames),
    armies: Object.fromEntries(Object.entries(raw.armies ?? {}).filter(([name]) => known.has(name))),
    armyNames: Object.fromEntries(Object.entries(raw.armyNames ?? {}).filter(([name]) => known.has(name))),
    relations: Array.isArray(raw.relations) ? raw.relations.filter(bothKnown) : [],
    treaties: Array.isArray(raw.treaties) ? raw.treaties.filter(bothKnown) : []
  };
  if (raw.startingInfrastructure !== undefined && raw.startingInfrastructure !== null) {
    pruned.startingInfrastructure = raw.startingInfrastructure;
  }
  const rules = Object.fromEntries(Object.entries(raw.confederationRules ?? {}).filter(([name]) => known.has(name)));
  if (Object.keys(rules).length) pruned.confederationRules = rules;
  if (Array.isArray(raw.unMembers)) {
    pruned.unMembers = raw.unMembers.map((name) => cleanName(name)).filter((name) => known.has(name));
  }
  const stateGoals = pruneScenarioStateGoals(raw.stateGoals, known);
  if (Object.keys(stateGoals).length) pruned.stateGoals = stateGoals;
  const nameSchedule = pruneScenarioNameSchedules(raw.nameSchedule, known);
  if (Object.keys(nameSchedule).length) pruned.nameSchedule = nameSchedule;
  const colorSchedule = pruneScenarioColorSchedules(raw.colorSchedule, known);
  if (Object.keys(colorSchedule).length) pruned.colorSchedule = colorSchedule;
  const memberFormations = pruneScenarioMemberFormations(raw.memberFormations, known);
  if (Object.keys(memberFormations).length) pruned.memberFormations = memberFormations;
  return pruned;
}

function isScenarioEmpty(scenario) {
  if (!scenario) return true;
  const hasInfra = scenario.startingInfrastructure !== undefined && scenario.startingInfrastructure !== null;
  return !Object.keys(scenario.armies ?? {}).length
    && !Object.keys(scenario.armyNames ?? {}).length
    && !hasInfra
    && !(scenario.nationalities ?? []).length
    && !Object.keys(scenario.stateNationalities ?? {}).length
    && !(scenario.relations ?? []).length
    && !(scenario.treaties ?? []).length
    && !Object.keys(scenario.confederationRules ?? {}).length
    && !(scenario.unMembers ?? []).length
    && !Object.keys(scenario.stateGoals ?? {}).length
    && !Object.keys(scenario.nameSchedule ?? {}).length
    && !Object.keys(scenario.colorSchedule ?? {}).length
    && !Object.keys(scenario.memberFormations ?? {}).length;
}

function scenarioDefinesArmies(scenario, stateName) {
  return Boolean(scenario?.armies) && Object.prototype.hasOwnProperty.call(scenario.armies, stateName);
}

export {
  DEFAULT_EQUAL_STARTING_INFRASTRUCTURE,
  MAX_SCENARIO_ARMIES_PER_STATE,
  MAX_SCENARIO_ARMY_NAME,
  MAX_SCENARIO_ARMY_NAMES_PER_STATE,
  STARTING_INFRASTRUCTURE_MAX,
  STARTING_INFRASTRUCTURE_MIN,
  emptyMapScenario,
  isScenarioEmpty,
  normalizeMapScenario,
  pruneMapScenario,
  scenarioDefinesArmies
};
