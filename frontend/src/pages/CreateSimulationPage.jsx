import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHero from '../components/PageHero';
import CreationStepper from '../components/CreationStepper';
import CreateSimulationDetailsStep from '../components/CreateSimulationDetailsStep';
import CreateSimulationPreviewStep from '../components/CreateSimulationPreviewStep';
import MapLayoutEditor from '../components/map/MapLayoutEditor';
import useMapLayoutEditor from '../hooks/useMapLayoutEditor';
import { createSimulation } from '../api/simulationsApi';
import {
  createEmptyCreationStateDraft,
  ensureTrailingCreationStateDraft,
  isCreationStateDraftComplete,
  resolveCreationStateDraftsForSubmit
} from '../utils/simulationCreationUi';
import { applyCreationColors, buildCreationMapModel, buildDefaultCreationColors } from '../utils/simulationCreationMapUi';

const stepDescriptions = [
  'Unesi osnovne parametre i drzave. Cim popunis jednu drzavu, automatski se otvara naredni red. Drzava moze odmah biti i konfederacija.',
  'Kontinent je tacne velicine zbira svih teritorija. Prevlaci drzave, zamenjuj im mesta, zakljucaj polozaje, izaberi boje i sa kim moraju graniciti.',
  'Proveri mapu i podatke pre kreiranja. Mapa samo prikazuje teritorije i ne menja obracune u igri.'
];

function CreateSimulationPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [simulationName, setSimulationName] = useState('');
  const [startYear, setStartYear] = useState('2026');
  const [states, setStates] = useState([createEmptyCreationStateDraft()]);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const statesForSubmit = useMemo(() => resolveCreationStateDraftsForSubmit(states), [states]);
  const { entries, groups } = useMemo(() => buildCreationMapModel(statesForSubmit), [statesForSubmit]);
  const defaultColors = useMemo(() => buildDefaultCreationColors(statesForSubmit), [statesForSubmit]);
  const editor = useMapLayoutEditor({ entries, initialColors: defaultColors, enabled: step > 0 });

  const detailsComplete = simulationName.trim() !== '' && startYear !== ''
    && statesForSubmit.length > 0 && statesForSubmit.every(isCreationStateDraftComplete);
  const hasTerritory = entries.some((entry) => entry.km2 > 0);
  const mapReady = Boolean(editor.result) && editor.isResultCurrent && !editor.isComputing;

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
    if (step === 0 && !hasTerritory) {
      setMessage({ type: 'error', text: 'Bar jedna drzava mora imati teritoriju da bi mapa mogla da se napravi.' });
      return;
    }
    setStep((current) => Math.min(2, current + 1));
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (step < 2) {
      goNext();
      return;
    }
    try {
      setIsSaving(true);
      const response = await createSimulation({
        name: simulationName,
        startYear,
        states: applyCreationColors(statesForSubmit, editor.state.colors),
        map: { seed: editor.state.seed, anchors: editor.state.anchors }
      });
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
      <section className={`panel-card ${step === 1 ? 'creation-map-card' : ''}`}>
        <CreationStepper
          activeIndex={step}
          onSelect={(index) => (index <= step ? setStep(index) : goNext())}
          maxReachableIndex={detailsComplete && hasTerritory ? 2 : 0}
        />
        <form onSubmit={handleSubmit} className="simulation-form">
          {step === 0 ? (
            <CreateSimulationDetailsStep
              simulationName={simulationName}
              startYear={startYear}
              states={states}
              onNameChange={setSimulationName}
              onYearChange={setStartYear}
              onStateChange={handleStateChange}
              onDeleteState={handleDeleteState}
            />
          ) : null}
          {step === 1 ? <MapLayoutEditor editor={editor} entries={entries} groups={groups} /> : null}
          {step === 2 ? (
            <CreateSimulationPreviewStep simulationName={simulationName} startYear={startYear} editor={editor} entries={entries} />
          ) : null}

          <div className="form-actions creation-actions">
            {step > 0 ? (
              <button type="button" className="button secondary" onClick={() => setStep(step - 1)}>Nazad</button>
            ) : null}
            {step < 2 ? (
              <button type="button" className="button primary" onClick={goNext} disabled={step === 1 && !mapReady}>
                {step === 0 ? 'Dalje: raspored na mapi' : 'Dalje: pregled'}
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
