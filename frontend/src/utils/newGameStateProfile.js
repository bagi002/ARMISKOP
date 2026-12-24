import { describePower, listStartNeighbors } from '../../../shared/game/startDifficulty.js';
import { listPlayableSlots } from '../../../shared/game/confederationPlay.js';
import { resolveNationalGoalLabel } from '../../../shared/government/nationalGoalPolicy.js';
import { pickPlural } from '../../../shared/naming/plural.js';

// Dosije države u novoj igri (REQ-SW-1438, Issue #884): polazno stanje, susjedi i prvi cilj, sve iz šablona scenarija.
// Podatak koji scenarij nema se izostavlja, pa ekran radi i za korisničke mape.
const formatNumber = (value) => Math.round(Number(value) || 0).toLocaleString('sr-RS');
const REPUBLICS = ['republike', 'republike', 'republika'];

const stateOf = (template, slot) => (slot.kind === 'member'
  ? template.states[slot.stateIndex].memberStates[slot.memberIndex]
  : template.states[slot.stateIndex]);

function describeSlotKind(slot) {
  if (slot.kind === 'confederation') return `Konfederacija od ${slot.memberCount} ${pickPlural(slot.memberCount, REPUBLICS)}`;
  return slot.kind === 'member' ? `Republika · ${slot.confederationName}` : 'Samostalna država';
}

function describeArmies(scenario, name) {
  const armies = scenario?.armies?.[name];
  if (!Array.isArray(armies)) return 'Podrazumijevana vojska';
  if (!armies.length) return 'Bez vojske';
  return armies.map((army) => (army.personnel ? `${army.name} (${formatNumber(army.personnel)})` : army.name)).join(', ');
}

function countCities(state) {
  return (state.memberStates ?? []).length
    ? state.memberStates.reduce((total, member) => total + (member.cities?.length ?? 0), 0)
    : state.cities?.length ?? 0;
}

function buildStartFacts(template, slot) {
  const { scenario } = template;
  const state = stateOf(template, slot);
  const power = describePower(slot.kind === 'member' ? { ...template, states: [state] } : template)[slot.kind === 'member' ? 0 : slot.stateIndex];
  const nationality = scenario?.nationalities?.find((entry) => entry.id === scenario.stateNationalities?.[slot.name])?.name;
  const cities = countCities(state);
  return [
    power.population > 0 ? { label: 'Stanovništvo', value: formatNumber(power.population), numeric: true } : null,
    slot.territoryKm2 > 0 ? { label: 'Teritorija', value: `${formatNumber(slot.territoryKm2)} km²`, numeric: true } : null,
    cities ? { label: 'Gradovi', value: formatNumber(cities), numeric: true } : null,
    { label: 'Početna kasa', value: power.treasury > 0 ? `${formatNumber(power.treasury)} EUR` : 'Prazna', numeric: power.treasury > 0 },
    { label: 'Vojska na početku', value: describeArmies(scenario, slot.name) },
    nationality ? { label: 'Nacionalnost', value: nationality } : null
  ].filter(Boolean);
}

function buildNeighborRows(template, slot, neighbors) {
  return listStartNeighbors(template, slot, neighbors).sort((a, b) => a.relation - b.relation || a.name.localeCompare(b.name, 'sr'))
    .map(({ name, relation, relationLevel }) => ({ name, relation: relation > 0 ? `+${relation}` : String(relation).replace('-', '−'), level: relationLevel.label, tone: relationLevel.key }));
}

const GOAL_TEXT = Object.freeze({
  independence: ({ confederationName }) => `Izbori nezavisnost${confederationName ? ` od države ${confederationName}` : ''}.`,
  unify_with: ({ stateName }) => `Ujedini se sa državom ${stateName}.`,
  control_cities: ({ cityNames }) => `Preuzmi gradove: ${(cityNames ?? []).join(', ')}.`,
  form_state: ({ formedStateName }) => `Osnuj državu ${formedStateName}.`,
  protect_kin: () => 'Zaštiti sunarodnike koji žive van tvojih granica.',
  status_quo: (_params, slot) => (slot.kind === 'confederation' ? 'Sačuvaj republike na okupu i mir na granicama.' : 'Sačuvaj sadašnje granice i mir.'),
  economic_power: () => 'Izgradi najjaču privredu u okruženju.',
  alliance_with: ({ stateName }) => `Sklopi savez sa državom ${stateName}.`
});

// Prvi cilj partije: najvažniji cilj scenarija za početnu godinu; mapa bez ciljeva dobija opšti prvi korak.
function describeFirstGoal(template, slot, year) {
  const entry = template.scenario?.stateGoals?.[slot.name];
  const band = (entry?.goalSchedule ?? []).find((item) => item.fromYear <= year && (item.toYear ?? Infinity) >= year);
  const goals = band?.goals ?? (Array.isArray(entry) ? entry : entry?.goals) ?? [];
  const [goal] = [...goals].sort((a, b) => a.priority - b.priority);
  const text = goal && GOAL_TEXT[goal.kind]?.(goal.params ?? {}, slot);
  return text
    ? { title: resolveNationalGoalLabel(goal.kind), text }
    : { title: 'Učvrsti državu', text: 'Uredi budžet, popuni kasu i provjeri odnose sa susjedima.' };
}

// Klik na kartu: prvi klik na konfederaciju bira nju, sljedeći bira republiku pod pokazivačem, a treći vraća konfederaciju.
function resolveMapPick(slots, currentKey, territoryKey) {
  const territory = slots.find((slot) => slot.key === territoryKey);
  if (!territory || territory.kind !== 'member') return territory?.key ?? null;
  const current = slots.find((slot) => slot.key === currentKey);
  const parent = slots.find((slot) => slot.kind === 'confederation' && slot.stateIndex === territory.stateIndex);
  return current?.stateIndex === territory.stateIndex && currentKey !== territoryKey ? territoryKey : parent.key;
}

const findChosenSlot = (template, control) => listPlayableSlots(template).find((slot) => control?.[slot.key] === 0) ?? null;

export { buildNeighborRows, buildStartFacts, describeFirstGoal, describeSlotKind, findChosenSlot, resolveMapPick };
