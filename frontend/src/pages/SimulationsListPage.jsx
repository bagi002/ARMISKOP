import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import { deleteSimulation, fetchSimulations } from '../api/simulationsApi';

function formatCreatedAt(createdAt) {
  if (!createdAt) {
    return 'Nepoznato vreme';
  }

  const parsed = new Date(createdAt);

  if (Number.isNaN(parsed.getTime())) {
    return createdAt;
  }

  return parsed.toLocaleString('sr-RS');
}

function SimulationsListPage() {
  const [simulations, setSimulations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleteError, setDeleteError] = useState('');
  const [deletingSimulationId, setDeletingSimulationId] = useState(null);

  useEffect(() => {
    let isActive = true;

    async function loadSimulations() {
      try {
        const response = await fetchSimulations();

        if (!isActive) {
          return;
        }

        setSimulations(response);
      } catch (loadError) {
        if (!isActive) {
          return;
        }

        setError(loadError.message);
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    loadSimulations();

    return () => {
      isActive = false;
    };
  }, []);

  const handleDeleteSimulation = async (simulation) => {
    const isConfirmed = globalThis.confirm(
      `Obrisi simulaciju "${simulation.name}"?\n\nOva akcija brise i sve povezane drzave, vojske, market i UN podatke.`
    );

    if (!isConfirmed) {
      return;
    }

    try {
      setDeleteError('');
      setDeletingSimulationId(simulation.id);
      await deleteSimulation(simulation.id);
      setSimulations((previous) => previous.filter((entry) => entry.id !== simulation.id));
    } catch (error) {
      setDeleteError(error.message);
    } finally {
      setDeletingSimulationId(null);
    }
  };

  return (
    <>
      <PageHero
        title="Pregled postojecih simulacija"
        description="Izaberi simulaciju za nastavak rada ili obrisi stare zapise uz potvrdu."
      />

      <section className="simulation-list-section panel-card">
        <h2>Sacuvane simulacije</h2>

        {isLoading ? <p className="muted-text">Ucitavanje simulacija...</p> : null}

        {!isLoading && error ? <p className="form-message error">{error}</p> : null}
        {!isLoading && deleteError ? <p className="form-message error">{deleteError}</p> : null}

        {!isLoading && !error && simulations.length === 0 ? (
          <div className="empty-state">
            <p className="muted-text">Jos uvek nema kreiranih simulacija.</p>
            <Link to="/simulations/new" className="button secondary">
              Kreiraj prvu simulaciju
            </Link>
          </div>
        ) : null}

        {!isLoading && !error && simulations.length > 0 ? (
          <div className="simulation-list-grid">
            {simulations.map((simulation) => (
              <article key={simulation.id} className="simulation-list-card">
                <h3>{simulation.name}</h3>
                {simulation.mode === 'multiplayer' ? <span className="multiplayer-pill ready">Multiplayer</span> : null}
                <p className="muted-text">Pocetna godina: {simulation.startYear}</p>
                <p className="muted-text">Broj drzava: {simulation.stateCount ?? 0}</p>
                <p className="muted-text">Kreirano: {formatCreatedAt(simulation.createdAt)}</p>
                <div className="simulation-list-actions">
                  <button
                    type="button"
                    className="button danger"
                    onClick={() => handleDeleteSimulation(simulation)}
                    disabled={deletingSimulationId === simulation.id}
                  >
                    {deletingSimulationId === simulation.id ? 'Brisanje...' : 'Obrisi'}
                  </button>
                  <Link to={`/simulations/${simulation.id}`} className="button primary">
                    Otvori simulaciju
                  </Link>
                </div>
              </article>
            ))}
          </div>
        ) : null}
      </section>
    </>
  );
}

export default SimulationsListPage;
