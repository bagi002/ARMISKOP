import { LOYAL_DESIRE_MAX } from '../confederation/memberStancePolicy.js';
import { resolveRelationLevel } from '../diplomacy/relationPolicy.js';
import { layoutKey } from '../map/layoutEntries.js';
import { pickPlural } from '../naming/plural.js';

// Težina početka države (REQ-SW-1438, Issue #884): računa se samo iz podataka scenarija i susjedstva na karti.
// Svaki poen ima napisan razlog; bez podataka o snazi ili bez karte ocjene nema (null).
const STRONGER_RATIO = 1.25;
const OVERWHELMING_RATIO = 2.5;
const TREASURY_BAND = Object.freeze({ poor: 0.5, rich: 1.5 });
const LEVELS = Object.freeze([
  { key: 'hard', label: 'Teško', rank: 3, minScore: 4 },
  { key: 'medium', label: 'Srednje', rank: 2, minScore: 2 },
  { key: 'easy', label: 'Lako', rank: 1, minScore: -Infinity }
]);

const sum = (values) => values.reduce((total, value) => total + (Number(value) || 0), 0);
const cityName = (city) => (typeof city === 'string' ? city : city?.name);

// Teritorije koje nosilac drži na karti: članice konfederacije ili sama država.
function listTerritories(state, stateIndex) {
  return (state.memberStates ?? []).length
    ? state.memberStates.map((member, memberIndex) => ({ key: layoutKey(stateIndex, memberIndex), state: member }))
    : [{ key: layoutKey(stateIndex), state }];
}

function sumPopulation(scenario, territories) {
  return sum(territories.flatMap(({ state }) => (state.cities ?? []).map((city) => scenario?.cities?.[cityName(city)]?.population)));
}

function sumPersonnel(scenario, names) {
  return sum(names.flatMap((name) => (scenario?.armies?.[name] ?? []).map((army) => army.personnel)));
}

function describePower(template) {
  const { scenario } = template;
  return (template.states ?? []).map((state, stateIndex) => {
    const territories = listTerritories(state, stateIndex);
    const names = [...new Set([state.name, ...territories.map((entry) => entry.state.name)])];
    return {
      stateIndex,
      name: state.name,
      territoryKeys: territories.map((entry) => entry.key),
      personnel: sumPersonnel(scenario, names),
      population: sumPopulation(scenario, territories),
      treasury: sum([state.startingBudgetEur, ...(state.memberStates ?? []).map((member) => member.startingBudgetEur)])
    };
  });
}

// Snaga se poredi po prvom podatku koji imaju sve države: ljudstvo vojski, stanovništvo, pa početna kasa.
const MEASURES = Object.freeze([
  { key: 'personnel', text: 'po ljudstvu vojske', more: 'više vojnika' },
  { key: 'population', text: 'po broju stanovnika', more: 'više stanovnika' },
  { key: 'treasury', text: 'po početnoj kasi', more: 'veću kasu' }
]);

const relationBetween = (scenario, left, right) => (scenario?.relations ?? [])
  .find((entry) => (entry.a === left && entry.b === right) || (entry.a === right && entry.b === left))?.value ?? 0;

// Susjedi po karti: države koje dodiruju bar jednu od datih teritorija, bez sopstvene konfederacije.
function listStartNeighbors(template, slot, neighbors) {
  if (!neighbors) return [];
  const powers = describePower(template);
  const keys = slot.kind === 'member' ? [slot.key] : powers[slot.stateIndex].territoryKeys;
  const touching = new Set(keys.flatMap((key) => neighbors[key] ?? []));
  const own = powers[slot.stateIndex];
  return powers.filter((entry) => entry.stateIndex !== slot.stateIndex && entry.territoryKeys.some((key) => touching.has(key)))
    .map((entry) => {
      const relation = relationBetween(template.scenario, own.name, entry.name);
      return { ...entry, relation, relationLevel: resolveRelationLevel(relation) };
    });
}

const joinNames = (entries) => entries.map((entry) => entry.name).join(', ');

function judgeNeighbors(own, neighbors, measure, slot) {
  const stronger = neighbors.filter((entry) => entry[measure.key] >= own[measure.key] * STRONGER_RATIO)
    .sort((a, b) => b[measure.key] - a[measure.key]);
  const reasons = [];
  if (stronger.length) {
    const count = stronger.length === 1 ? 'Jači susjed' : `${stronger.length} ${pickPlural(stronger.length, ['jači susjed', 'jača susjeda', 'jačih susjeda'])}`;
    reasons.push({ points: Math.min(2, stronger.length), text: `${count} ${measure.text}: ${joinNames(stronger)}.` });
    const ratio = stronger[0][measure.key] / own[measure.key];
    if (ratio >= OVERWHELMING_RATIO) {
      reasons.push({ points: 1, text: `${stronger[0].name} ima ${ratio.toLocaleString('sr-RS', { maximumFractionDigits: 1 })} puta ${measure.more}.` });
    }
  } else if (neighbors.length) reasons.push({ points: 0, text: `Nijedan susjed nije znatno jači ${measure.text}.` });
  else reasons.push({ points: 0, text: slot.kind === 'member' ? 'Nema susjeda van konfederacije.' : 'Nema kopnenih susjeda.' });
  const bad = neighbors.filter((entry) => ['cold', 'hostile'].includes(entry.relationLevel.key));
  if (bad.length) reasons.push({ points: Math.min(2, bad.length), text: `Loši odnosi: ${joinNames(bad)}.` });
  return reasons;
}

function judgeTreasury(own, powers) {
  if (own.treasury <= 0) return [{ points: 1, text: 'Početna kasa je prazna.' }];
  const average = sum(powers.map((entry) => entry.treasury)) / powers.length;
  if (own.treasury < average * TREASURY_BAND.poor) return [{ points: 1, text: 'Početna kasa je manja od polovine prosjeka scenarija.' }];
  if (own.treasury > average * TREASURY_BAND.rich) return [{ points: -1, text: 'Početna kasa je znatno veća od prosjeka scenarija.' }];
  return [];
}

function listIndependenceYears(scenario, name) {
  const entry = scenario?.stateGoals?.[name];
  const wants = (goals) => (goals ?? []).some((goal) => goal.kind === 'independence');
  if (Array.isArray(entry)) return wants(entry) ? [-Infinity] : [];
  return [...(wants(entry?.goals) ? [-Infinity] : []), ...(entry?.goalSchedule ?? []).filter((band) => wants(band.goals)).map((band) => band.fromYear)];
}

function judgeConfederation(template, slot) {
  const { scenario } = template;
  const rules = scenario?.confederationRules ?? {};
  if (slot.kind === 'member') {
    return rules[slot.name]?.armyAllowed === false ? [{ points: 1, text: 'Republika nema svoju vojsku; odbranu vodi konfederacija.' }] : [];
  }
  if (slot.kind !== 'confederation') return [];
  const members = template.states[slot.stateIndex].memberStates;
  const startYear = Number(template.suggestedStartYear) || 0;
  const firstYear = (name) => Math.min(...listIndependenceYears(scenario, name), Infinity);
  const restless = members.filter(({ name }) => Number(rules[name]?.independenceDesire ?? 0) > LOYAL_DESIRE_MAX || firstYear(name) <= startYear);
  const later = members.filter((member) => !restless.includes(member) && Number.isFinite(firstYear(member.name)));
  return [
    ...(restless.length ? [{ points: 1, text: `Nezadovoljne republike: ${joinNames(restless)}.` }] : []),
    ...(later.length ? [{ points: 1, text: `Kasnije traže nezavisnost: ${later.map(({ name }) => `${name} (${firstYear(name)})`).join(', ')}.` }] : [])
  ];
}

// neighbors: { teritorija: [susjedne teritorije] } iz rasporeda karte; null dok se karta računa.
function evaluateStartDifficulty(template, slot, neighbors) {
  if (!slot || !neighbors) return null;
  const powers = describePower(template);
  const measure = MEASURES.find(({ key }) => powers.length > 0 && powers.every((entry) => entry[key] > 0));
  if (!measure) return null;
  const own = powers[slot.stateIndex];
  const reasons = [
    ...judgeNeighbors(own, listStartNeighbors(template, slot, neighbors), measure, slot),
    ...judgeTreasury(own, powers),
    ...judgeConfederation(template, slot)
  ].map(({ points, text }) => ({ text, tone: points > 0 ? 'bad' : 'good', points }));
  const score = sum(reasons.map((reason) => reason.points));
  const { key, label, rank } = LEVELS.find((level) => score >= level.minScore);
  return { key, label, rank, score, reasons };
}

export { describePower, evaluateStartDifficulty, listStartNeighbors };
