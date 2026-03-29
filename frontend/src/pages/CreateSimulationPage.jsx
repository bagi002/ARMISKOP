import { useMemo, useState } from 'react';
import PageHero from '../components/PageHero';
import StateFieldset from '../components/StateFieldset';
import { createSimulation } from '../api/simulationsApi';

function createEmptyStateDraft() {
  return {
    name: '',
    startingBudgetEur: '',
    territoryKm2: ''
  };
}

function CreateSimulationPage() {
  const [simulationName, setSimulationName] = useState('');
  const [startYear, setStartYear] = useState('2026');
  const [states, setStates] = useState([createEmptyStateDraft()]);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  const canSubmit = useMemo(() => {
    return simulationName.trim() !== '' && startYear !== '' && states.length > 0;
  }, [simulationName, startYear, states.length]);

  const handleStateChange = (index, field, value) => {
    setStates((previous) =>
      previous.map((entry, currentIndex) => {
        if (currentIndex !== index) {
          return entry;
        }

        return {
          ...entry,
          [field]: value
        };
      })
    );
  };

  const handleAddState = () => {
    setStates((previous) => [...previous, createEmptyStateDraft()]);
  };

  const handleDeleteState = (index) => {
    setStates((previous) => {
      if (previous.length === 1) {
        return previous;
      }

      return previous.filter((_, currentIndex) => currentIndex !== index);
    });
  };

  const resetForm = () => {
    setSimulationName('');
    setStartYear('2026');
    setStates([createEmptyStateDraft()]);
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setMessage({ type: '', text: '' });

    const payload = {
      name: simulationName,
      startYear,
      states
    };

    try {
      setIsSaving(true);
      const response = await createSimulation(payload);
      setMessage({
        type: 'success',
        text: `Simulacija "${response.name}" je kreirana sa ${response.states.length} drzava.`
      });
      resetForm();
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
        description="Unesi osnovne parametre i drzave koje ulaze u simulaciju. Budzeti se unose u evrima (EUR), a teritorija u km^2 (1 km^2 je jedna jedinica teritorije)."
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
              <button type="button" className="button secondary" onClick={handleAddState}>
                Dodaj drzavu
              </button>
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
