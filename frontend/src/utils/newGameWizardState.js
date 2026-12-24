import { suggestGameName } from './newGameName.js';
import { chooseSingleOwnership, listPlayableSlots } from '../../../shared/game/confederationPlay.js';
import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { STATE_CONTROL } from '../../../shared/game/stateControl.js';
import { layoutKey } from '../../../shared/map/layoutEntries.js';
import { createPlayerDraft } from './multiplayerCreationUi.js';
import { resetControl, validateWizardStep } from './newGameWizardUi.js';

// Prelazi stanja čarobnjaka nove igre (REQ-SW-579, REQ-SW-961): važeći unos ostaje pri povratku kroz korake,
// a promjena scenarija ili načina igre kaže zašto je raniji izbor države prestao da važi.

const DEFAULT_START_YEAR = 2026;
const suggestedYear = (template) => String(template?.suggestedStartYear ?? DEFAULT_START_YEAR);

function initialPlayers(mode) {
  const { minPlayers } = resolveModeCapabilities(mode);
  return Array.from({ length: minPlayers }, (_value, index) => createPlayerDraft(index));
}

// Igrači ostaju pri promjeni načina igre koliko god novi mod dozvoljava; nedostajući dobijaju podrazumijevano ime.
function fitPlayersToMode(players, mode) {
  const { minPlayers, maxPlayers } = resolveModeCapabilities(mode);
  const kept = (players ?? []).slice(0, maxPlayers);
  while (kept.length < minPlayers) kept.push(createPlayerDraft(kept.length));
  return kept;
}

function applyConfederationExclusive(ownership, template, slotKey, value) {
  const next = { ...ownership, [slotKey]: value };
  if (!Number.isInteger(value) || !template) return next;
  const match = /^s(\d+)(?:m(\d+))?$/.exec(slotKey);
  if (!match) return next;
  const stateIndex = Number(match[1]);
  const state = template.states?.[stateIndex];
  if (state?.type !== 'confederation') return next;
  if (match[2] === undefined) {
    (state.memberStates ?? []).forEach((_member, memberIndex) => {
      next[layoutKey(stateIndex, memberIndex)] = STATE_CONTROL.AI;
    });
  } else {
    next[layoutKey(stateIndex)] = STATE_CONTROL.AI;
  }
  return next;
}

const assignedSlots = (template, control) => listPlayableSlots(template)
  .filter((slot) => Number.isInteger(control?.[slot.key]))
  .map((slot) => ({ name: slot.name, owner: control[slot.key] }));

const quoteList = (names) => names.map((name) => `„${name}“`).join(', ');

// Dodjela iz starog scenarija prelazi u novi po imenu države; šta ne postoji u novom scenariju se poništava uz poruku.
function carryControl(mode, previousTemplate, previousControl, template, playerCount) {
  if (!mode) return { control: {}, notice: '' };
  const fallback = resetControl(mode, template, playerCount);
  const previous = previousTemplate ? assignedSlots(previousTemplate, previousControl) : [];
  if (!previous.length) return { control: fallback, notice: '' };
  const slotsByName = new Map(listPlayableSlots(template).map((slot) => [slot.name, slot]));
  const missing = previous.filter((entry) => !slotsByName.has(entry.name)).map((entry) => entry.name);
  const kept = previous.filter((entry) => slotsByName.has(entry.name));
  const scenario = `„${template.name}“`;
  if (resolveModeCapabilities(mode).maxPlayers === 1) {
    if (kept.length) return { control: chooseSingleOwnership(template, slotsByName.get(kept[0].name).key), notice: '' };
    const chosen = listPlayableSlots(template).find((slot) => fallback[slot.key] === 0);
    return {
      control: fallback,
      notice: `Država ${quoteList(missing)} ne postoji u scenariju ${scenario}, pa raniji izbor više ne važi.`
        + (chosen ? ` Izabrana je „${chosen.name}“; promijeni je ako želiš.` : ' Izaberi novu državu.')
    };
  }
  if (!kept.length) {
    return { control: fallback, notice: `U scenariju ${scenario} nema ranije dodijeljenih država (${quoteList(missing)}), pa je dodjela vraćena na početnu.` };
  }
  let control = chooseSingleOwnership(template, null);
  kept.forEach((entry) => {
    control = applyConfederationExclusive(control, template, slotsByName.get(entry.name).key, entry.owner);
  });
  const notice = missing.length
    ? `U scenariju ${scenario} nema država ${quoteList(missing)}, pa je njihova dodjela poništena. Provjeri da svaki igrač ima državu.`
    : '';
  return { control, notice };
}

// Novi scenarij: ime i godina prate scenario dok ih igrač nije sam promijenio; isti scenarij ne mijenja ništa.
function applyScenario(current, template) {
  const previous = current.template;
  if (previous && previous.id === template.id) return { template, error: '', errorField: '' };
  const nameIsDefault = !current.name.trim() || current.name === suggestGameName(current);
  const yearIsDefault = !current.startYear || current.startYear === suggestedYear(previous);
  const startYear = yearIsDefault ? suggestedYear(template) : current.startYear;
  const { control, notice } = carryControl(current.mode, previous, current.control, template, current.players.length);
  return {
    template,
    name: nameIsDefault ? suggestGameName({ mode: current.mode, template, control, startYear }) : current.name,
    startYear,
    control,
    notice,
    error: '',
    errorField: ''
  };
}

// Izmjena države, godine ili načina igre mijenja i ime dok ga igrač nije sam upisao (REQ-SW-1460).
function applyWizardPatch(current, patch) {
  const next = { ...current, ...patch };
  const followsSuggestion = !('name' in patch) && current.template && current.name === suggestGameName(current);
  return followsSuggestion ? { ...next, name: suggestGameName(next) } : next;
}

// Isti način igre čuva igrače i dodjelu; drugi način vraća dodjelu na početnu i to kaže.
function applyModeChoice(current, mode) {
  if (mode === current.mode) return { error: '', errorField: '' };
  const players = current.mode ? fitPlayersToMode(current.players, mode) : initialPlayers(mode);
  const hadChoice = Boolean(current.mode && current.template && assignedSlots(current.template, current.control).length);
  return {
    mode,
    players,
    control: resetControl(mode, current.template, players.length),
    notice: hadChoice ? 'Način igre je promijenjen, pa je dodjela država vraćena na početnu.' : '',
    error: '',
    errorField: ''
  };
}

// Greška koraka i polje koje dobija fokus: ime igrača, dodjela država ili početna godina.
function describeWizardProblem(stepKey, wizard) {
  const message = validateWizardStep(stepKey, wizard);
  if (!message) return null;
  if (stepKey === 'briefing') return { message, field: 'startYear' };
  if (stepKey !== 'states') return { message, field: '' };
  if (resolveModeCapabilities(wizard.mode).usesSeats && (wizard.players ?? []).length > 1) {
    const names = wizard.players.map((player) => player.name.trim().toLowerCase());
    const empty = names.findIndex((name) => !name);
    if (empty >= 0) return { message, field: `player-${empty}` };
    const duplicate = names.findIndex((name, index) => names.indexOf(name) !== index);
    if (duplicate >= 0) return { message, field: `player-${duplicate}` };
  }
  return { message, field: 'states' };
}

const INLINE_FIELDS = /^(player-\d+|startYear|name)$/;
const isInlineField = (field) => INLINE_FIELDS.test(field ?? '');
const fieldElementId = (field) => `ng-field-${field}`;

export {
  applyConfederationExclusive,
  applyModeChoice,
  applyScenario,
  applyWizardPatch,
  describeWizardProblem,
  fieldElementId,
  fitPlayersToMode,
  initialPlayers,
  isInlineField
};
