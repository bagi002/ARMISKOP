import { useEffect, useMemo, useState } from 'react';
import { isScenarioEmpty } from '../../../shared/game/mapScenario.js';
import { describeNationalityStartProblem } from '../../../shared/game/scenarioNationalities.js';
import { citiesToSlots, citySlot, describeNationalityDraftProblem, slotsToCities, slotsToCityWeights } from '../utils/mapNationalityDraftUi';
import useDecorEditorState from './useDecorEditorState';
import useMapLayoutEditor from './useMapLayoutEditor';
import { buildDraftSignature, buildMapSavePayload, describeDraftProblem, resolveDraftObstacle } from '../utils/mapDraftUi';
import {
  emptyScenario,
  listScenarioStateNames,
  renameScenarioStateKey,
  syncScenarioToStates
} from '../utils/mapScenarioDraftUi';
import {
  applyGeographyKm2, buildStateKeyMap, freezeGeography, geographyTerritoryKm2, remapGeographyKeys
} from '../utils/geographyEditUi';
import { buildCreationMapModel, buildDefaultCreationColors } from '../utils/simulationCreationMapUi';
import {
  ensureTrailingCreationStateDraft,
  createEmptyCreationStateDraft,
  isCreationStateDraftComplete,
  resolveCreationStateDraftsForSubmit
} from '../utils/simulationCreationUi';
import {
  addCityNameDraft,
  removeLastCityDraft,
  buildCreationCityMarkers,
  buildCreationCityPlans,
  findDuplicateCityName,
  updateCityCellDraft,
  updateCityNameDraft
} from '../utils/simulationCreationCitiesUi';

// Stanje nacrta mape (REQ-SW-585), izdvojeno iz starog carobnjaka kreiranja: drzave, raspored (worker),
// gradovi, dekor i scenario (REQ-SW-607). `initial` je nacrt iz templateToDraft; hook se montira jednom po mapi.
function useMapDraft(initial, { stepKey }) {
  const [name, setName] = useState(initial.name);
  const [description, setDescription] = useState(initial.description);
  const [startYear, setStartYear] = useState(initial.startYear);
  const [states, setStates] = useState(initial.states);
  const [cityNames, setCityNames] = useState(initial.cityNames);
  const [cityCells, setCityCells] = useState(initial.cityCells);
  const [scenario, setScenario] = useState(() => initial.scenario ?? emptyScenario());
  const [cityNationalities, setCityNationalities] = useState(() => citiesToSlots(initial.scenario, initial.cityNames));

  // Na koraku "Države" raspored se ne računa pri svakoj izmjeni, nego tek kad ga čuvanje zatraži (REQ-SW-1217).
  const [isLayoutRequested, requestLayout] = useState(false);

  const draftStates = useMemo(() => resolveCreationStateDraftsForSubmit(states), [states]);
  const draftModel = useMemo(() => buildCreationMapModel(draftStates), [draftStates]);
  const defaultColors = useMemo(() => buildDefaultCreationColors(draftStates), [draftStates]);
  const editor = useMapLayoutEditor({
    entries: draftModel.entries,
    initialGeography: initial.geography ?? null,
    initialColors: { ...defaultColors, ...initial.colors },
    initialSeed: initial.seed,
    initialAnchors: initial.anchors,
    enabled: stepKey !== 'states' || isLayoutRequested
  });
  const geography = editor.state.geography;
  const statesForSubmit = useMemo(
    () => (geography ? applyGeographyKm2(draftStates, geographyTerritoryKm2(geography)) : draftStates),
    [draftStates, geography]
  );
  const { entries, groups } = useMemo(
    () => (geography ? buildCreationMapModel(statesForSubmit) : draftModel),
    [geography, statesForSubmit, draftModel]
  );
  const decorEditor = useDecorEditorState({ isActive: stepKey === 'decor', initialSettings: initial.decor });
  const mapResult = editor.isResultCurrent ? editor.result : null;
  const cityWeights = useMemo(() => slotsToCityWeights(cityNationalities), [cityNationalities]);
  const cityPlans = useMemo(
    () => buildCreationCityPlans(entries, mapResult, cityNames, cityWeights),
    [entries, mapResult, cityNames, cityWeights]
  );
  const cityMarkers = useMemo(() => buildCreationCityMarkers(cityPlans, mapResult, cityCells), [cityPlans, mapResult, cityCells]);
  const scenarioForSave = useMemo(() => {
    const synced = syncScenarioToStates(scenario, statesForSubmit);
    return { ...synced, cities: synced.nationalities?.length ? slotsToCities(cityNationalities, cityPlans) : {} };
  }, [scenario, statesForSubmit, cityNationalities, cityPlans]);
  const nationalityProblem = useMemo(() => describeNationalityDraftProblem(scenarioForSave, statesForSubmit), [scenarioForSave, statesForSubmit]);
  const startProblem = useMemo(
    () => describeNationalityStartProblem(scenarioForSave, listScenarioStateNames(statesForSubmit)),
    [scenarioForSave, statesForSubmit]
  );

  useEffect(() => {
    editor.actions.mergeDefaultColors(defaultColors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultColors]);

  const detailsComplete = statesForSubmit.length > 0 && statesForSubmit.every(isCreationStateDraftComplete);
  const hasTerritory = entries.some((entry) => entry.km2 > 0);
  const duplicateCityName = findDuplicateCityName(cityPlans);
  const payload = useMemo(() => buildMapSavePayload({
    name, description, startYear, statesForSubmit, colors: editor.state.colors, seed: editor.state.seed,
    anchors: editor.state.anchors, cityPlans, cityMarkers, decor: decorEditor.settings, geography,
    scenario: isScenarioEmpty(scenarioForSave) ? null : scenarioForSave
  }), [name, description, startYear, statesForSubmit, editor.state, cityPlans, cityMarkers, decorEditor.settings, geography, scenarioForSave]);
  const signatureOf = (savedName) => buildDraftSignature({
    name: savedName, description, startYear, draftStates, layout: { ...editor.state, colors: { ...defaultColors, ...editor.state.colors } },
    cityNames, cityCells, decor: decorEditor.settings, scenario, cityNationalities
  });
  const signature = useMemo(() => signatureOf(name),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [name, description, startYear, draftStates, editor.state, defaultColors, cityNames, cityCells, decorEditor.settings, scenario, cityNationalities]);
  // Polazno stanje je netaknut nacrt, a poslije čuvanja ono što je stvarno poslato.
  const [baseline, setBaseline] = useState(signature);

  const remapScenarioNames = (previousStates, nextStates) => {
    setScenario((current) => {
      let next = current;
      previousStates.forEach((oldState, index) => {
        const neu = nextStates[index];
        if (!neu) return;
        const oldName = String(oldState?.name ?? '').trim();
        const newName = String(neu.name ?? '').trim();
        if (oldName && newName && oldName !== newName) next = renameScenarioStateKey(next, oldName, newName);
        const oldMembers = oldState?.memberStates ?? [];
        const newMembers = neu.memberStates ?? [];
        oldMembers.forEach((oldMember, memberIndex) => {
          const newMember = newMembers[memberIndex];
          const from = String(oldMember?.name ?? '').trim();
          const to = String(newMember?.name ?? '').trim();
          if (from && to && from !== to) next = renameScenarioStateKey(next, from, to);
        });
      });
      return next;
    });
  };

  const facts = { name, statesForSubmit, detailsComplete, hasTerritory, duplicateCityName };
  const obstacle = resolveDraftObstacle(facts);
  return {
    name, setName, description, setDescription, startYear, setStartYear,
    states, entries, groups, statesForSubmit, editor, decorEditor, cityPlans, cityMarkers, cityNames, payload,
    scenario, setScenario, cityNationalities, setCityNationalities, nationalityProblem, startProblem,
    problem: obstacle.message || nationalityProblem,
    problemTarget: obstacle.message ? obstacle.target : (nationalityProblem ? 'nationalities' : null),
    layoutProblem: describeDraftProblem({ ...facts, forStep: 'layout' }),
    layoutStatus: editor.layoutStatus, layoutError: editor.error, requestLayout,
    isDirty: signature !== baseline,
    signature,
    // Poziva se nad nacrtom koji je poslat (REQ-SW-1202): kasniji unos ostaje nesačuvana izmjena. Kopija nosi novo
    // ime, osim ako ga je igrač u međuvremenu promijenio.
    markSaved: (savedName) => {
      setBaseline(signatureOf(savedName));
      if (savedName !== name.trim()) setName((current) => (current === name ? savedName : current));
    },
    geography,
    freezeGeography: () => editor.actions.setGeography(freezeGeography(editor.result)),
    releaseGeography: () => editor.actions.setGeography(null),
    changeState: (index, field, value) => {
      const next = ensureTrailingCreationStateDraft(states.map((entry, current) => (current === index ? { ...entry, [field]: value } : entry)));
      if (field === 'name' || field === 'memberStates') remapScenarioNames(states, next);
      if (geography) editor.actions.remapGeography((current) => remapGeographyKeys(current, buildStateKeyMap(states, next)));
      setStates(next);
    },
    deleteState: (index) => {
      const filtered = states.filter((_, current) => current !== index);
      const next = ensureTrailingCreationStateDraft(filtered.length ? filtered : [createEmptyCreationStateDraft()]);
      if (geography) editor.actions.remapGeography((current) => remapGeographyKeys(current, buildStateKeyMap(states, next, index)));
      setStates(next);
      setScenario((current) => syncScenarioToStates(current, resolveCreationStateDraftsForSubmit(next)));
    },
    renameCity: (key, index, value) => setCityNames((previous) => updateCityNameDraft(previous, key, index, value)),
    moveCity: (marker, cell) => setCityCells((previous) => updateCityCellDraft(previous, marker.ownerKey, marker.index, cell)),
    resetCity: (key, index) => setCityCells((previous) => updateCityCellDraft(previous, key, index, undefined)),
    resetAllCities: () => setCityCells({}),
    addCity: (plan) => setCityNames((previous) => addCityNameDraft(previous, plan, cityPlans)),
    removeLastCity: (plan) => {
      const next = removeLastCityDraft(cityNames, cityCells, plan);
      setCityNames(next.cityNames);
      setCityCells(next.cityCells);
      setCityNationalities((current) => {
        const copy = { ...current };
        delete copy[citySlot(plan.key, plan.cities.length - 1)];
        return copy;
      });
    }
  };
}

export default useMapDraft;
