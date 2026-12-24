import { suggestGameName } from './newGameName.js';
import {
  chooseSingleOwnership,
  defaultOwnershipControl,
  listPlayableSlots,
  validateOwnershipControl
} from '../../../shared/game/confederationPlay.js';
import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { STATE_CONTROL } from '../../../shared/game/stateControl.js';
import { describeNationalityStartProblem } from '../../../shared/game/scenarioNationalities.js';
import { START_YEAR_MESSAGE, isValidStartYear } from '../../../shared/game/index.js';

// Nova igra kao ekrani glavnog menija (REQ-SW-579, REQ-SW-612, REQ-SW-961): Način igre -> Scenarij -> Države -> Pregled.
const WIZARD_STEPS = Object.freeze([
  { key: 'mode', label: 'Način igre' },
  { key: 'map', label: 'Scenarij' },
  { key: 'states', label: 'Države' },
  { key: 'briefing', label: 'Pregled' }
]);

function formatStepLabel(index) {
  return `KORAK ${index + 1}/${WIZARD_STEPS.length} · ${WIZARD_STEPS[index].label.toUpperCase()}`;
}

function listControlOptions(mode, players) {
  const capabilities = resolveModeCapabilities(mode);
  if (!capabilities.usesSeats) return [{ value: STATE_CONTROL.MANUAL, label: 'Ručno (GM)' }, { value: STATE_CONTROL.AI, label: 'Full AI' }];
  const options = players.map((player, index) => ({ value: index, label: player.name || `Igrač ${index + 1}`, color: player.color }));
  return capabilities.aiStatesWithoutPlayer ? [...options, { value: STATE_CONTROL.AI, label: 'Vlada države' }] : options;
}

function remapControlAfterRemoval(ownership, removedIndex, mode) {
  const fallback = resolveModeCapabilities(mode).aiStatesWithoutPlayer ? STATE_CONTROL.AI : 0;
  return Object.fromEntries(Object.entries(ownership ?? {}).map(([key, value]) => {
    if (!Number.isInteger(value)) return [key, value];
    if (value === removedIndex) return [key, fallback];
    return [key, value > removedIndex ? value - 1 : value];
  }));
}

// Razlog zasto mapa ne moze pokrenuti partiju (REQ-SW-641).
function describeMapStartProblem(template) {
  const names = (template?.states ?? []).flatMap((state) => [state.name, ...(state.memberStates ?? []).map((member) => member.name)]);
  return describeNationalityStartProblem(template?.scenario, names);
}

function validateWizardStep(stepKey, wizard) {
  if (stepKey === 'mode') return wizard.mode ? '' : 'Izaberi način igre.';
  if (stepKey === 'map') return wizard.template ? describeMapStartProblem(wizard.template) : 'Izaberi scenarij iz kataloga.';
  if (stepKey === 'states') {
    const startProblem = wizard.template?.id ? describeMapStartProblem(wizard.template) : '';
    if (startProblem) return startProblem;
    const usesSeats = resolveModeCapabilities(wizard.mode).usesSeats;
    if (usesSeats && wizard.players.some((player) => !player.name.trim())) return 'Svaki igrač mora imati ime.';
    const names = wizard.players.map((player) => player.name.trim().toLowerCase());
    if (usesSeats && new Set(names).size !== names.length) return 'Imena igrača moraju biti različita.';
    return validateOwnershipControl(wizard.mode, {
      ownership: wizard.control,
      playerCount: usesSeats ? wizard.players.length : 0,
      template: wizard.template
    });
  }
  const year = Number(wizard.startYear);
  if (!isValidStartYear(year)) return START_YEAR_MESSAGE;
  return '';
}

function buildWizardPayload(wizard) {
  const usesSeats = resolveModeCapabilities(wizard.mode).usesSeats;
  return {
    name: wizard.name.trim() || suggestGameName(wizard),
    startYear: Number(wizard.startYear),
    mode: wizard.mode,
    mapTemplateId: wizard.template.id,
    ...(usesSeats ? { players: wizard.players.map((player) => ({ name: player.name.trim(), color: player.color })) } : {}),
    stateControl: { ...wizard.control }
  };
}

function summarizeControl(wizard) {
  const options = listControlOptions(wizard.mode, wizard.players);
  return listPlayableSlots(wizard.template).map((slot) => ({
    name: slot.kind === 'confederation' ? `${slot.name} (konfederacija)` : slot.kind === 'member' ? `${slot.name} · ${slot.confederationName}` : slot.name,
    value: wizard.control?.[slot.key],
    owner: options.find((option) => option.value === wizard.control?.[slot.key])?.label ?? '—'
  })).filter((row) => row.value !== STATE_CONTROL.AI).map(({ name, owner }) => ({ name, owner }));
}

function resetControl(mode, template, playerCount) {
  return template ? defaultOwnershipControl(mode, template, playerCount) : {};
}

function resolveWizardStepIndex(stepIndex, direction, { skipMap = false } = {}) {
  let next = stepIndex + direction;
  while (next >= 0 && next < WIZARD_STEPS.length && skipMap && WIZARD_STEPS[next].key === 'map') {
    next += direction;
  }
  return next;
}

function resolveInitialWizardStep({ mode = null, mapId = null } = {}) {
  if (mode && mapId) return 2;
  if (mode) return 1;
  return 0;
}

export {
  WIZARD_STEPS,
  buildWizardPayload,
  chooseSingleOwnership,
  chooseSingleOwnership as chooseSingleState,
  describeMapStartProblem,
  formatStepLabel,
  listControlOptions,
  listPlayableSlots,
  remapControlAfterRemoval,
  resetControl,
  resolveInitialWizardStep,
  resolveWizardStepIndex,
  summarizeControl,
  validateWizardStep
};
