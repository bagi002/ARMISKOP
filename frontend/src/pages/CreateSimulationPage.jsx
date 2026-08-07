import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import PageHero from '../components/PageHero';
import StateFieldset from '../components/StateFieldset';
import { createSimulation } from '../api/simulationsApi';
import {
  createEmptyCreationStateDraft,
  ensureTrailingCreationStateDraft,
  isCreationStateDraftComplete,
  resolveCreationStateDraftsForSubmit
} from '../utils/simulationCreationUi';

function CreateSimulationPage() {
  const navigate = useNavigate();
  const [simulationName, setSimulationName] = useState('');
  const [startYear, setStartYear] = useState('2026');
  const [states, setStates] = useState([createEmptyCreationStateDraft()]);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });
  const statesForSubmit = useMemo(() => resolveCreationStateDraftsForSubmit(states), [states]);

  const canSubmit = useMemo(() => {
    return (
      simulationName.trim() !== '' &&
      startYear !== '' &&
      statesForSubmit.length > 0 &&
      statesForSubmit.every(isCreationStateDraftComplete)
    );
  }, [simulationName, startYear, statesForSubmit]);

  const handleStateChange = (index, field, value) => {
    setStates((previous) =>
      ensureTrailingCreationStateDraft(previous.map((entry, currentIndex) => {
        if (currentIndex !== index) {
          return entry;
        }

        return {
          ...entry,
          [field]: value
        };
      }))
    );
  };

  const handleDeleteState = (index) => {
    setStates((previous) => {
      const filteredStates = previous.filter((_, currentIndex) => currentIndex !== index);

      return ensureTrailingCreationStateDraft(filteredStates.length > 0 ? filteredStates : [createEmptyCreationStateDraft()]);
    });
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage({ type: '', text: '' });

    if (!canSubmit) {
      setMessage({
        type: 'error',
        text: 'Unesi naziv simulacije, pocetnu godinu i bar jednu kompletno popunjenu drzavu.'
      });
      return;
    }

    const payload = {
      name: simulationName,
      startYear,
      states: statesForSubmit
    };

    try {
      setIsSaving(true);
      const response = await createSimulation(payload);
      navigate(`/simulations/${response.id}`);
    } catch (error) {
      setMessage({
        type: 'error',
        text: error.message
      });
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <>
      <PageHero
        title="Kreiranje nove simulacije"
        description="Unesi osnovne parametre i drzave koje ulaze u simulaciju. Cim popunis jednu drzavu, automatski se otvara naredni red. Drzava moze odmah biti i konfederacija."
      />

      <section className="panel-card">
        <h2>Podaci simulacije</h2>
        <form onSubmit={handleSubmit} className="simulation-form">
          <div className="form-grid">
            <label>
              Naziv simulacije
              <input
                type="text"
                value={simulationName}
                onChange={(event) => setSimulationName(event.target.value)}
                placeholder="npr. Balkanski balans 2030"
                required
              />
            </label>
            <label>
              Pocetna godina
              <input
                type="number"
                min="1900"
                max="2500"
                value={startYear}
                onChange={(event) => setStartYear(event.target.value)}
                required
              />
            </label>
          </div>

          <div className="states-section">
            <div className="states-section-header">
              <h3>Drzave</h3>
              <p className="muted-text">Novo polje se pojavljuje automatski nakon popunjavanja prethodne drzave.</p>
            </div>

            {states.map((stateDraft, index) => (
              <StateFieldset
                key={`state-${index}`}
                index={index}
                stateDraft={stateDraft}
                onChange={handleStateChange}
                onDelete={handleDeleteState}
                canDelete={states.length > 1}
              />
            ))}
          </div>

          <div className="form-actions">
            <button type="submit" className="button primary" disabled={!canSubmit || isSaving}>
              {isSaving ? 'Cuvanje...' : 'Kreiraj simulaciju'}
            </button>
          </div>

          {message.text ? (
            <p className={`form-message ${message.type === 'success' ? 'success' : 'error'}`}>
              {message.text}
            </p>
          ) : null}
        </form>
      </section>
    </>
  );
}

export default CreateSimulationPage;
