import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { fetchSimulationArmyById, fetchSimulationById } from '../api/simulationsApi';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';

const categoryLabels = [
  { key: 'armoredVehicleCount', label: 'Oklopna vozila' },
  { key: 'artilleryCount', label: 'Artiljerija' },
  { key: 'tankCount', label: 'Tenkovi' },
  { key: 'pvoCount', label: 'PVO' },
  { key: 'helicopterCount', label: 'Helikopteri' },
  { key: 'airplaneCount', label: 'Avioni' }
];

function SimulationArmyDetailsPage() {
  const { simulationId, armyId } = useParams();
  const [simulation, setSimulation] = useState(null);
  const [army, setArmy] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let isActive = true;

    async function loadArmyDetails() {
      try {
        const [simulationResponse, armyResponse] = await Promise.all([
          fetchSimulationById(simulationId),
          fetchSimulationArmyById(simulationId, armyId)
        ]);

        if (!isActive) {
          return;
        }

        setSimulation(simulationResponse);
        setArmy(armyResponse);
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

    loadArmyDetails();

    return () => {
      isActive = false;
    };
  }, [armyId, simulationId]);

  if (isLoading) {
    return (
      <section className="panel-card">
        <p className="muted-text">Ucitavanje detalja vojske...</p>
      </section>
    );
  }

  if (error || !simulation || !army) {
    return (
      <section className="panel-card">
        <h1>Detalji vojske nisu dostupni</h1>
        <p className="form-message error">{error || 'Doslo je do greske prilikom ucitavanja podataka.'}</p>
        <Link to={`/simulations/${simulationId}/armies`} className="button secondary">
          Nazad na listu vojski
        </Link>
      </section>
    );
  }

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="armies" />

      <div className="simulation-main-content">
        <PageHero
          title={`${army.name} - Struktura vojske`}
          description={`Pripadnost: ${army.stateName}. Ova stranica predstavlja osnovu za punu hijerarhiju iz REQ-013.`}
          actions={
            <Link to={`/simulations/${simulationId}/armies`} className="button secondary">
              Nazad na vojske
            </Link>
          }
        />

        <section className="panel-card army-details-card">
          <h2>Osnovni podaci</h2>
          <div className="army-stats-grid">
            <div className="summary-stat">
              <span>Poeni vojske</span>
              <strong>{(army.points ?? 0).toLocaleString('sr-RS')}</strong>
            </div>
            <div className="summary-stat">
              <span>Ukupno naoruzanja</span>
              <strong>{(army.totalWeaponCount ?? 0).toLocaleString('sr-RS')}</strong>
            </div>
          </div>

          <div className="army-category-grid">
            {categoryLabels.map((category) => (
              <article key={category.key} className="army-category-card">
                <span>{category.label}</span>
                <strong>{(army[category.key] ?? 0).toLocaleString('sr-RS')}</strong>
              </article>
            ))}
          </div>
        </section>

        <section className="panel-card army-details-card">
          <h2>Struktura grupa (podloga za REQ-013)</h2>
          <p className="muted-text">
            Svaka novokreirana vojska automatski dobija default grupu <strong>Rezerva</strong>. U sledecem koraku ovde
            uvodimo punu hijerarhiju holding grupa, jedinica i prebacivanje naoruzanja.
          </p>

          <div className="armies-table-wrap">
            <table className="armies-table army-groups-table">
              <thead>
                <tr>
                  <th scope="col">Grupa</th>
                  <th scope="col">Tip</th>
                  <th scope="col">Poeni</th>
                  <th scope="col">Ukupno naoruzanja</th>
                </tr>
              </thead>
              <tbody>
                {army.groups.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="muted-text">
                      Vojska trenutno nema grupa.
                    </td>
                  </tr>
                ) : (
                  army.groups.map((group) => (
                    <tr key={group.id}>
                      <td>
                        <div className="army-group-name" style={{ paddingLeft: `${group.depth * 16}px` }}>
                          <strong>{group.name}</strong>
                          {group.isDefault ? <span className="state-badge member">Default</span> : null}
                        </div>
                      </td>
                      <td>{group.type === 'holding' ? 'Holding grupa' : 'Jedinica'}</td>
                      <td>{(group.points ?? 0).toLocaleString('sr-RS')}</td>
                      <td>{(group.totalWeaponCount ?? 0).toLocaleString('sr-RS')}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

export default SimulationArmyDetailsPage;
