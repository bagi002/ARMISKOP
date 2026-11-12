import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHero from '../components/PageHero';
import CreationStepper from '../components/CreationStepper';
import CreateSimulationDetailsStep from '../components/CreateSimulationDetailsStep';
import CreateSimulationPreviewStep from '../components/CreateSimulationPreviewStep';
import CreateSimulationCitiesStep from '../components/CreateSimulationCitiesStep';
import MapLayoutEditor from '../components/map/MapLayoutEditor';
import DecorEditorStep from '../components/map/DecorEditorStep';
import useMapLayoutEditor from '../hooks/useMapLayoutEditor';
import useDecorEditorState from '../hooks/useDecorEditorState';
import { createSimulation } from '../api/simulationsApi';
import useMultiplayerCreation from '../hooks/useMultiplayerCreation';
import {
  CREATION_STEP_DESCRIPTIONS as stepDescriptions,
  createEmptyCreationStateDraft,
  ensureTrailingCreationStateDraft,
  isCreationStateDraftComplete,
  resolveCreationStateDraftsForSubmit
} from '../utils/simulationCreationUi';
import { buildCreationMapModel, buildDefaultCreationColors } from '../utils/simulationCreationMapUi';
import { buildCreationPayload } from '../utils/simulationCreationPayload';
import {
  buildCreationCityMarkers,
  buildCreationCityPlans,
  findDuplicateCityName,
  updateCityCellDraft,
  updateCityNameDraft
} from '../utils/simulationCreationCitiesUi';

const DECOR_STEP = 3;
const LAST_STEP = 4;

function CreateSimulationPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [simulationName, setSimulationName] = useState('');
  const [startYear, setStartYear] = useState('2026');
  const [states, setStates] = useState([createEmptyCreationStateDraft()]);
  const multiplayer = useMultiplayerCreation(setStates);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const statesForSubmit = useMemo(() => resolveCreationStateDraftsForSubmit(states), [states]);
  const { entries, groups } = useMemo(() => buildCreationMapModel(statesForSubmit), [statesForSubmit]);
  const defaultColors = useMemo(() => buildDefaultCreationColors(statesForSubmit), [statesForSubmit]);
  const editor = useMapLayoutEditor({ entries, initialColors: defaultColors, enabled: step > 0 });
  const [cityNames, setCityNames] = useState({});
  const mapResult = editor.isResultCurrent ? editor.result : null;
  const cityPlans = useMemo(() => buildCreationCityPlans(entries, mapResult, cityNames), [entries, mapResult, cityNames]);
  const [cityCells, setCityCells] = useState({});
  const decorEditor = useDecorEditorState({ isActive: step === DECOR_STEP });
  const cityMarkers = useMemo(
    () => buildCreationCityMarkers(cityPlans, mapResult, cityCells),
    [cityPlans, mapResult, cityCells]
  );

  const detailsComplete = simulationName.trim() !== '' && startYear !== ''
    && statesForSubmit.length > 0 && statesForSubmit.every(isCreationStateDraftComplete);
  const hasTerritory = entries.some((entry) => entry.km2 > 0);
  const mapReady = Boolean(editor.result) && editor.isResultCurrent && !editor.isComputing;
  const duplicateCityName = findDuplicateCityName(cityPlans);
  const duplicateCityMessage = `Dva grada ne mogu imati isto ime ("${duplicateCityName}").`;

  useEffect(() => {
    editor.actions.mergeDefaultColors(defaultColors);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [defaultColors]);

  const handleStateChange = (index, field, value) => {
    setStates((previous) => ensureTrailingCreationStateDraft(
      previous.map((entry, currentIndex) => (currentIndex === index ? { ...entry, [field]: value } : entry))
    ));
  };

  const handleDeleteState = (index) => {
    setStates((previous) => {
      const filtered = previous.filter((_, currentIndex) => currentIndex !== index);
      return ensureTrailingCreationStateDraft(filtered.length > 0 ? filtered : [createEmptyCreationStateDraft()]);
    });
  };

  const goNext = () => {
    setMessage({ type: '', text: '' });
    if (step === 0 && !detailsComplete) {
      setMessage({ type: 'error', text: 'Unesi naziv simulacije, pocetnu godinu i bar jednu kompletno popunjenu drzavu.' });
      return;
    }
    const multiplayerError = step === 0 ? multiplayer.validate(statesForSubmit) : '';
    if (multiplayerError) return setMessage({ type: 'error', text: multiplayerError });
    if (step === 0 && !hasTerritory) {
      setMessage({ type: 'error', text: 'Bar jedna drzava mora imati teritoriju da bi mapa mogla da se napravi.' });
      return;
    }
    if (step === 2 && duplicateCityName) {
      setMessage({ type: 'error', text: duplicateCityMessage });
      return;
    }
    setStep((current) => Math.min(LAST_STEP, current + 1));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (step < LAST_STEP) {
      goNext();
      return;
    }
    if (duplicateCityName) {
      setMessage({ type: 'error', text: duplicateCityMessage });
      return;
    }
    try {
      setIsSaving(true);
      const response = await createSimulation(buildCreationPayload({
        simulationName, startYear, multiplayer, statesForSubmit, editor, cityPlans, cityMarkers, decorSettings: decorEditor.settings
      }));
      navigate(`/simulations/${response.id}`);
    } catch (error) {
      setMessage({ type: 'error', text: error.message });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <PageHero title="Kreiranje nove simulacije" description={stepDescriptions[step]} />
      <section className={`panel-card ${step === 1 || step === DECOR_STEP ? 'creation-map-card' : ''}`}>
        <CreationStepper
          activeIndex={step}
          onSelect={(index) => (index <= step ? setStep(index) : goNext())}
          maxReachableIndex={detailsComplete && hasTerritory ? LAST_STEP : 0}
        />
        <form onSubmit={handleSubmit} className="simulation-form">
          {step === 0 ? (
            <CreateSimulationDetailsStep
              simulationName={simulationName}
              startYear={startYear}
              states={states}
              multiplayer={multiplayer}
              onNameChange={setSimulationName}
              onYearChange={setStartYear}
              onStateChange={handleStateChange}
              onDeleteState={handleDeleteState}
            />
          ) : null}
          {step === 1 ? <MapLayoutEditor editor={editor} entries={entries} groups={groups} /> : null}
          {step === 2 ? (
            <CreateSimulationCitiesStep
              plans={cityPlans}
              cityNames={cityNames}
              cityMarkers={cityMarkers}
              editor={editor}
              onCityNameChange={(key, index, value) => setCityNames((previous) => updateCityNameDraft(previous, key, index, value))}
              onCityMove={(marker, cell) => setCityCells((previous) => updateCityCellDraft(previous, marker.ownerKey, marker.index, cell))}
              onCityPositionReset={(key, index) => setCityCells((previous) => updateCityCellDraft(previous, key, index, undefined))}
              onAllCityPositionsReset={() => setCityCells({})}
            />
          ) : null}
          {step === DECOR_STEP ? (
            <DecorEditorStep
              result={editor.result}
              mapSeed={editor.state.seed}
              colorOf={(key) => editor.state.colors[key] ?? '#6b7a74'}
              nameOf={(key) => entries.find((entry) => entry.key === key)?.name ?? ''}
              cityMarkers={cityMarkers}
              editor={decorEditor}
            />
          ) : null}
          {step === LAST_STEP ? (
            <CreateSimulationPreviewStep
              simulationName={simulationName}
              startYear={startYear}
              editor={editor}
              entries={entries}
              cityMarkers={cityMarkers}
            />
          ) : null}

          <div className="form-actions creation-actions">
            {step > 0 ? (
              <button type="button" className="button secondary" onClick={() => setStep(step - 1)}>Nazad</button>
            ) : null}
            {step < LAST_STEP ? (
              <button type="button" className="button primary" onClick={goNext} disabled={step >= 1 && !mapReady}>
                {['Dalje: raspored na mapi', 'Dalje: gradovi', 'Dalje: detalji mape', 'Dalje: pregled'][step]}
              </button>
            ) : (
              <button type="submit" className="button primary" disabled={isSaving || !mapReady || !detailsComplete}>
                {isSaving ? 'Cuvanje...' : 'Kreiraj simulaciju'}
              </button>
            )}
          </div>

          {message.text ? <p className={`form-message ${message.type === 'success' ? 'success' : 'error'}`}>{message.text}</p> : null}
        </form>
      </section>
    </>
  );
}

export default CreateSimulationPage;
