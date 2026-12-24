import { pickPlural } from '../../../shared/naming/plural.js';
import { formatRoundedNumber } from './displayNumber.js';
import { layoutKey } from './mapEngine.js';
import { listColorChanges } from './mapScenarioColorsUi.js';
import { listArmies, listScenarioTargets, resolveArmyMode } from './mapScenarioDraftUi.js';
import { listGoalBands, listStateGoals } from './mapScenarioGoalsUi.js';
import { listNameChanges } from './mapScenarioNamesUi.js';
import { isCreationStateDraftComplete, isCreationStateDraftMeaningful } from './simulationCreationUi.js';

// Editor mapa u Komandnom stolu (REQ-SW-1461): spisak država lijevo, a uređuje se samo izabrana. Izbor važi u svim
// koracima, pa ključ nosi redni broj države u nacrtu i, za članicu, njen broj u konfederaciji.
const KIND_LABELS = Object.freeze({ confederation: 'Konfederacija', member: 'Članica', state: 'Država' });

function pickKey(draftIndex, memberIndex = null) {
  return memberIndex === null || memberIndex === undefined ? String(draftIndex) : `${draftIndex}.${memberIndex}`;
}

const pickedStateIndex = (key) => Number(String(key).split('.')[0]) || 0;

// Države i članice koje imaju ime; `mapKey` je teritorija na mapi, a konfederacija nosi teritorije svojih članica.
function buildStatePicks(states, statesForSubmit) {
  const draftIndexes = states.map((_, index) => index).filter((index) => isCreationStateDraftMeaningful(states[index]));
  return listScenarioTargets(statesForSubmit).map((target) => ({
    ...target,
    key: pickKey(draftIndexes[target.stateIndex] ?? target.stateIndex, target.memberIndex),
    mapKey: layoutKey(target.stateIndex, target.memberIndex),
    mapKeys: target.kind === 'confederation'
      ? (statesForSubmit[target.stateIndex].memberStates ?? []).map((_, index) => layoutKey(target.stateIndex, index))
      : [layoutKey(target.stateIndex, target.memberIndex)],
    kindLabel: KIND_LABELS[target.kind]
  }));
}

// Izbor koji više ne postoji prelazi na istu državu, pa na prvu u spisku.
function resolvePick(picks, key) {
  return picks.find((pick) => pick.key === key)
    ?? picks.find((pick) => pickedStateIndex(pick.key) === pickedStateIndex(key))
    ?? picks[0] ?? null;
}

const count = (value, forms) => `${value} ${pickPlural(value, forms)}`;

// Red u spisku koraka Države: isti podaci koje nosi obrazac, a nepotpuna država to kaže tekstom.
function describeStateRow(state, index, submitted = null) {
  const name = String(state.name ?? '').trim();
  const isConfederation = state.type === 'confederation';
  const members = (state.memberStates ?? []).filter((member) => String(member.name ?? '').trim());
  const km2 = isConfederation
    ? (submitted?.memberStates ?? members).reduce((sum, member) => sum + (Number(member.territoryKm2) || 0), 0)
    : Number(submitted?.territoryKm2 ?? state.territoryKm2) || 0;
  const isEmpty = !isCreationStateDraftMeaningful(state);
  return {
    key: pickKey(index),
    name: name || (isEmpty ? 'Nova država' : 'Bez imena'),
    type: isConfederation ? `Konfederacija · ${count(members.length, ['članica', 'članice', 'članica'])}` : 'Obična država',
    budget: String(state.startingBudgetEur ?? '').trim() ? `${formatRoundedNumber(Number(state.startingBudgetEur))} EUR` : '—',
    territory: km2 > 0 ? `${formatRoundedNumber(km2)} km²` : '—',
    status: isEmpty ? 'Prazno' : isCreationStateDraftComplete(state) ? 'Popunjeno' : 'Nepotpuno',
    isEmpty,
    isIncomplete: !isEmpty && !isCreationStateDraftComplete(state)
  };
}

function describeTitular(scenario, target) {
  const id = scenario?.stateNationalities?.[target.name];
  const entry = (scenario?.nationalities ?? []).find((nation) => nation.id === id);
  return entry ? { text: entry.name || entry.id, isMissing: false } : { text: 'Nije izabrana', isMissing: true };
}

// Šta je u koraku Scenario već zadato za državu; bez unosa važi podrazumijevana vojska i nema drugih stavki.
function describeScenarioSetup(scenario, target) {
  const mode = resolveArmyMode(scenario, target.name);
  const armies = listArmies(scenario, target.name).length;
  const bands = listGoalBands(scenario, target.name).length;
  const goals = listStateGoals(scenario, target.name).length;
  const names = listNameChanges(scenario, target.name).length;
  const colors = listColorChanges(scenario, target.name).length;
  return [
    mode === 'custom' ? count(armies, ['vojska', 'vojske', 'vojski']) : mode === 'none' ? 'bez vojske' : 'podrazumijevana vojska',
    goals ? count(goals, ['cilj', 'cilja', 'ciljeva']) : '',
    bands ? count(bands, ['period', 'perioda', 'perioda']) : '',
    names ? count(names, ['promjena imena', 'promjene imena', 'promjena imena']) : '',
    colors ? count(colors, ['promjena boje', 'promjene boje', 'promjena boje']) : ''
  ].filter(Boolean).join(' · ');
}

export { KIND_LABELS, buildStatePicks, describeScenarioSetup, describeStateRow, describeTitular, pickKey, pickedStateIndex, resolvePick };
