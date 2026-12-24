import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSimulationFromMap, fetchMapTemplate } from '../api/mapsApi';
import { resolveModeCapabilities } from '../../../shared/game/gameModes.js';
import { resolveCreationModeFromQuery } from '../utils/gameModeUi';
import { describeMapAvailability } from '../utils/mapCatalogUi';
import { createPlayerDraft } from '../utils/multiplayerCreationUi';
import {
  WIZARD_STEPS,
  buildWizardPayload,
  chooseSingleOwnership,
  describeMapStartProblem,
  remapControlAfterRemoval,
  resolveInitialWizardStep,
  resolveWizardStepIndex
} from '../utils/newGameWizardUi';
import {
  applyConfederationExclusive, applyModeChoice, applyScenario, applyWizardPatch, describeWizardProblem, initialPlayers
} from '../utils/newGameWizardState';

const CLEAR_ERROR = Object.freeze({ error: '', errorField: '' });

// Stanje nove igre (REQ-SW-579, REQ-SW-961): način igre, scenario iz kataloga, igrači, dodjela država, ime i godina.
// ?map=<id> (REQ-SW-605) unaprijed učitava scenario i preskače njegov korak.
// Važi samo odgovor za posljednji izabrani scenarij (REQ-SW-1185): openingId je scenarij koji se upravo otvara, a
// novi izbor ili povratak poništava raniji zahtjev. Neuspjeh koraka postavlja grešku i polje (errorField);
// focusRequest je nov objekat pri svakom neuspjehu, pa ekran ponovo fokusira prvo neispravno polje.
function useNewGameWizard(initialMode, { mapId = null } = {}) {
  const navigate = useNavigate();
  const [wizard, setWizard] = useState(() => ({
    stepIndex: resolveInitialWizardStep({ mode: initialMode, mapId }),
    mode: initialMode,
    template: null,
    openingId: null,
    players: initialMode ? initialPlayers(initialMode) : [],
    control: {},
    name: '',
    startYear: '',
    notice: '',
    error: '',
    errorField: '',
    focusRequest: null,
    isSaving: false,
    mapLocked: Boolean(mapId)
  }));
  const openingRef = useRef(null);
  const mountedRef = useRef(true);
  useEffect(() => {
    mountedRef.current = true;
    return () => { mountedRef.current = false; };
  }, []);
  const update = useCallback((patch) => setWizard((current) => applyWizardPatch(current, typeof patch === 'function' ? patch(current) : patch)), []);
  const fail = useCallback((message, field = '') => update({ error: message, errorField: field, focusRequest: field ? { field } : null }), [update]);

  useEffect(() => {
    if (!mapId) return undefined;
    let active = true;
    fetchMapTemplate(mapId)
      .then((map) => {
        if (!active) return;
        const unavailable = describeMapAvailability(map) || describeMapStartProblem(map.template);
        if (unavailable) {
          update((current) => ({ template: null, error: unavailable, mapLocked: false, stepIndex: Math.min(current.stepIndex, 1) }));
          return;
        }
        update((current) => ({ ...applyScenario(current, map.template), mapLocked: true }));
      })
      .catch((error) => {
        if (!active) return;
        update((current) => ({ error: error.message, mapLocked: false, stepIndex: Math.min(current.stepIndex, 1) }));
      });
    return () => { active = false; };
  }, [mapId, update]);

  const setMode = useCallback((mode, { advance = false } = {}) => update((current) => {
    if (!resolveCreationModeFromQuery(mode)) return {};
    return {
      ...applyModeChoice(current, mode),
      ...(advance ? { stepIndex: resolveWizardStepIndex(current.stepIndex, 1, { skipMap: current.mapLocked }) } : {})
    };
  }), [update]);

  // Izbor scenarija učitava pun šablon (isti scenario se ne učitava ponovo); sa advance odmah prelazi na "Države".
  const selectMap = useCallback(async (chosenMapId, { advance = false } = {}) => {
    const step = (current) => (advance ? { stepIndex: resolveWizardStepIndex(current.stepIndex, 1, { skipMap: false }) } : {});
    if (openingRef.current?.mapId === chosenMapId) return false;
    if (wizard.template?.id === chosenMapId) {
      openingRef.current = null;
      update((current) => ({ openingId: null, ...CLEAR_ERROR, ...step(current) }));
      return true;
    }
    const request = { mapId: chosenMapId };
    openingRef.current = request;
    update({ openingId: chosenMapId, ...CLEAR_ERROR });
    try {
      const map = await fetchMapTemplate(chosenMapId);
      if (openingRef.current !== request) return false;
      openingRef.current = null;
      const startProblem = describeMapAvailability(map) || describeMapStartProblem(map.template);
      if (startProblem) {
        update({ openingId: null });
        fail(startProblem);
        return false;
      }
      update((current) => ({ openingId: null, ...applyScenario(current, map.template), ...step(current) }));
      return true;
    } catch (error) {
      if (openingRef.current !== request) return false;
      openingRef.current = null;
      update({ openingId: null });
      fail(error.message);
      return false;
    }
  }, [fail, update, wizard.template?.id]);

  const setControl = useCallback((slotKey, value) => update((current) => {
    const singlePick = resolveModeCapabilities(current.mode).maxStatesPerPlayer === 1 && value === 0;
    return {
      control: singlePick
        ? chooseSingleOwnership(current.template, slotKey)
        : applyConfederationExclusive(current.control, current.template, slotKey, value),
      notice: '',
      ...CLEAR_ERROR
    };
  }), [update]);

  const addPlayer = useCallback(() => update((current) => (current.players.length >= resolveModeCapabilities(current.mode).maxPlayers
    ? {} : { players: [...current.players, createPlayerDraft(current.players.length)] })), [update]);
  const removePlayer = useCallback((index) => update((current) => ({
    players: current.players.filter((_player, position) => position !== index),
    control: remapControlAfterRemoval(current.control, index, current.mode),
    ...CLEAR_ERROR
  })), [update]);
  const changePlayer = useCallback((index, field, value) => update((current) => ({
    players: current.players.map((player, position) => (position === index ? { ...player, [field]: value } : player)),
    ...(current.errorField === `player-${index}` ? CLEAR_ERROR : {})
  })), [update]);

  // Dok se partija kreira povratak je onemogućen (REQ-SW-1210): zahtjev se ne može opozvati, pa bi igrač bez
  // upozorenja završio u novoj partiji. Ako ipak napusti stranicu (Nazad pregledača), odgovor ga ne prebacuje.
  const back = useCallback(() => {
    if (wizard.isSaving) return;
    openingRef.current = null;
    if (wizard.stepIndex === 0) navigate('/');
    else {
      update((current) => ({
        stepIndex: resolveWizardStepIndex(current.stepIndex, -1, { skipMap: current.mapLocked }),
        openingId: null,
        ...CLEAR_ERROR
      }));
    }
  }, [navigate, update, wizard.isSaving, wizard.stepIndex]);

  const create = useCallback(async () => {
    update({ isSaving: true, ...CLEAR_ERROR });
    try {
      const simulation = await createSimulationFromMap(buildWizardPayload(wizard));
      if (mountedRef.current) navigate(`/simulations/${simulation.id}`);
    } catch (createError) {
      update({ isSaving: false, error: createError.message, errorField: '' });
    }
  }, [navigate, update, wizard]);

  // „Započni odmah“ (REQ-SW-1438): partija sa predloženim imenom i godinom scenarija, bez koraka Pregled.
  const startNow = useCallback(async () => {
    if (wizard.isSaving || !wizard.template) return;
    const problem = describeWizardProblem('states', wizard) ?? describeWizardProblem('briefing', wizard);
    if (problem) fail(problem.message, problem.field);
    else await create();
  }, [create, fail, wizard]);

  const next = useCallback(async () => {
    const stepKey = WIZARD_STEPS[wizard.stepIndex].key;
    if (wizard.isSaving || (stepKey === 'states' && !wizard.template)) return undefined;
    if (!resolveCreationModeFromQuery(wizard.mode)) {
      return update({ stepIndex: 0, error: 'Izaberi dostupan način igre.', errorField: '' });
    }
    const problem = describeWizardProblem(stepKey, wizard);
    if (problem) return fail(problem.message, problem.field);
    if (wizard.stepIndex < WIZARD_STEPS.length - 1) {
      return update((current) => ({
        stepIndex: resolveWizardStepIndex(current.stepIndex, 1, { skipMap: current.mapLocked && Boolean(current.template) }),
        ...CLEAR_ERROR
      }));
    }
    return create();
  }, [create, fail, update, wizard]);

  return {
    wizard, back, next, startNow, setMode, selectMap, setControl, addPlayer, removePlayer, changePlayer,
    setName: (name) => update({ name }),
    setStartYear: (startYear) => update((current) => ({ startYear, ...(current.errorField === 'startYear' ? CLEAR_ERROR : {}) }))
  };
}

export default useNewGameWizard;
