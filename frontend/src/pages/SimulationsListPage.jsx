import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PageHero from '../components/PageHero';
import { fetchSimulations } from '../api/simulationsApi';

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

  return (
    <>
      <PageHero
        title="Pregled postojecih simulacija"
        description="Izaberi simulaciju i nastavi rad sa njenom pocetnom stranicom."
      />

      <section className="simulation-list-section panel-card">
        <h2>Sacuvane simulacije</h2>

        {isLoading ? <p className="muted-text">Ucitavanje simulacija...</p> : null}

        {!isLoading && error ? <p className="form-message error">{error}</p> : null}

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
                <p className="muted-text">Pocetna godina: {simulation.startYear}</p>
                <p className="muted-text">Broj drzava: {simulation.stateCount ?? 0}</p>
                <p className="muted-text">Kreirano: {formatCreatedAt(simulation.createdAt)}</p>
                <div className="simulation-list-actions">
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
