import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSimulationFromMap, fetchMapTemplate } from '../api/mapsApi';
import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { STATE_CONTROL } from '../../../shared/game/stateControl.js';
import { layoutKey } from '../../../shared/map/layoutEntries.js';
import { resolveCreationModeFromQuery } from '../utils/gameModeUi';
import { describeMapAvailability } from '../utils/mapCatalogUi';
import { createPlayerDraft } from '../utils/multiplayerCreationUi';
import {
  WIZARD_STEPS,
  buildWizardPayload,
  chooseSingleOwnership,
  describeMapStartProblem,
  remapControlAfterRemoval,
  resetControl,
  resolveInitialWizardStep,
  resolveWizardStepIndex,
  validateWizardStep
} from '../utils/newGameWizardUi';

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

function initialPlayers(mode) {
  const { minPlayers } = resolveModeCapabilities(mode);
  return Array.from({ length: minPlayers }, (_value, index) => createPlayerDraft(index));
}

// Stanje nove igre (REQ-SW-579): mod, mapa iz kataloga, igraci, dodjela drzava, ime i godina.
// ?map=<id> (REQ-SW-605) unaprijed ucitava mapu i preskace korak izbora mape.
function useNewGameWizard(initialMode, { mapId = null } = {}) {
  const navigate = useNavigate();
  const skipMap = Boolean(mapId);
  const [wizard, setWizard] = useState(() => ({
    stepIndex: resolveInitialWizardStep({ mode: initialMode, mapId }),
    mode: initialMode,
    template: null,
    players: initialMode ? initialPlayers(initialMode) : [],
    control: [],
    name: '',
    startYear: '',
    error: '',
    isSaving: false,
    mapLocked: skipMap
  }));
  const update = useCallback((patch) => setWizard((current) => ({ ...current, ...(typeof patch === 'function' ? patch(current) : patch) })), []);

  useEffect(() => {
    if (!mapId) return undefined;
    let active = true;
    fetchMapTemplate(mapId)
      .then((map) => {
        if (!active) return;
        const { template } = map;
        const unavailable = describeMapAvailability(map) || describeMapStartProblem(template);
        if (unavailable) {
          update((current) => ({ template: null, error: unavailable, mapLocked: false, stepIndex: Math.min(current.stepIndex, 1) }));
          return;
        }
        update((current) => ({
          template,
          name: template.name,
          startYear: String(template.suggestedStartYear ?? 2026),
          control: current.mode ? resetControl(current.mode, template, current.players.length) : {},
          mapLocked: true,
          error: ''
        }));
      })
      .catch((error) => {
        if (!active) return;
        update((current) => ({ error: error.message, mapLocked: false, stepIndex: Math.min(current.stepIndex, 1) }));
      });
    return () => {
      active = false;
    };
  }, [mapId, update]);

  const setMode = useCallback((mode, { advance = false } = {}) => update((current) => {
    if (!resolveCreationModeFromQuery(mode)) return {};
    const players = initialPlayers(mode);
    const nextIndex = advance
      ? resolveWizardStepIndex(current.stepIndex, 1, { skipMap: current.mapLocked })
      : current.stepIndex;
    return {
      mode,
      players,
      control: resetControl(mode, current.template, players.length),
      error: '',
      ...(advance ? { stepIndex: nextIndex } : {})
    };
  }), [update]);

  // Izbor mape ucitava pun sablon; sa advance odmah prelazi na korak "Drzave".
  const selectMap = useCallback(async (chosenMapId, { advance = false } = {}) => {
    try {
      const map = await fetchMapTemplate(chosenMapId);
      const { template } = map;
      const startProblem = describeMapAvailability(map) || describeMapStartProblem(template);
      if (startProblem) {
        update({ error: startProblem });
        return false;
      }
      update((current) => ({
        template,
        name: template.name,
        startYear: String(template.suggestedStartYear ?? 2026),
        control: resetControl(current.mode, template, current.players.length),
        error: '',
        ...(advance ? { stepIndex: resolveWizardStepIndex(current.stepIndex, 1, { skipMap: false }) } : {})
      }));
      return true;
    } catch (error) {
      update({ error: error.message });
      return false;
    }
  }, [update]);

  const setControl = useCallback((slotKey, value) => update((current) => {
    const singlePick = resolveModeCapabilities(current.mode).maxStatesPerPlayer === 1 && value === 0;
    return {
      control: singlePick
        ? chooseSingleOwnership(current.template, slotKey)
        : applyConfederationExclusive(current.control, current.template, slotKey, value),
      error: ''
    };
  }), [update]);

  const addPlayer = useCallback(() => update((current) => (current.players.length >= resolveModeCapabilities(current.mode).maxPlayers
    ? {} : { players: [...current.players, createPlayerDraft(current.players.length)] })), [update]);
  const removePlayer = useCallback((index) => update((current) => ({
    players: current.players.filter((_player, position) => position !== index),
    control: remapControlAfterRemoval(current.control, index, current.mode)
  })), [update]);
  const changePlayer = useCallback((index, field, value) => update((current) => ({
    players: current.players.map((player, position) => (position === index ? { ...player, [field]: value } : player))
  })), [update]);

  const back = useCallback(() => {
    if (wizard.stepIndex === 0) navigate('/');
    else {
      update((current) => ({
        stepIndex: resolveWizardStepIndex(current.stepIndex, -1, { skipMap: current.mapLocked }),
        error: ''
      }));
    }
  }, [navigate, update, wizard.stepIndex]);

  const next = useCallback(async () => {
    const stepKey = WIZARD_STEPS[wizard.stepIndex].key;
    if (wizard.isSaving || (stepKey === 'states' && !wizard.template)) return undefined;
    if (!resolveCreationModeFromQuery(wizard.mode)) {
      return update({ stepIndex: 0, error: 'Izaberi dostupan mod igre.' });
    }
    const error = validateWizardStep(stepKey, wizard);
    if (error) return update({ error });
    if (wizard.stepIndex < WIZARD_STEPS.length - 1) {
      return update((current) => ({
        stepIndex: resolveWizardStepIndex(current.stepIndex, 1, { skipMap: current.mapLocked && Boolean(current.template) }),
        error: ''
      }));
    }
    update({ isSaving: true, error: '' });
    try {
      const simulation = await createSimulationFromMap(buildWizardPayload(wizard));
      navigate(`/simulations/${simulation.id}`);
    } catch (createError) {
      update({ isSaving: false, error: createError.message });
    }
    return undefined;
  }, [navigate, update, wizard]);

  return {
    wizard, back, next, setMode, selectMap, setControl, addPlayer, removePlayer, changePlayer,
    setName: (name) => update({ name }), setStartYear: (startYear) => update({ startYear })
  };
}

export default useNewGameWizard;
