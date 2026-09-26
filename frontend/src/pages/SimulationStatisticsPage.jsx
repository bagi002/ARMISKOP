import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationStatistics } from '../api/simulationStatisticsApi';
import EconomyTabs from '../components/EconomyTabs';
import PageHero from '../components/PageHero';
import SimulationSidebar from '../components/SimulationSidebar';
import StatisticsArmiesPanel from '../components/StatisticsArmiesPanel';
import StatisticsStatesPanel from '../components/StatisticsStatesPanel';

function SimulationStatisticsPage() {
  const { simulationId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const activeTab = searchParams.get('tab') === 'armies' ? 'armies' : 'states';

  useEffect(() => {
    let isActive = true;
    fetchSimulationStatistics(simulationId)
      .then((response) => isActive && setRecord(response))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  if (error) {
    return (
      <section className="panel-card">
        <h1>Statistika nije dostupna</h1>
        <p className="form-message error">{error}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">Nazad na pocetnu simulacije</Link>
      </section>
    );
  }

  if (!record) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje statistike...</p></section>;
  }

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="statistics" />
      <div className="simulation-main-content city-page">
        <PageHero
          title={`${record.simulation.name} - Statistika`}
          description={`Kretanje drzava i vojski kroz zavrsene poteze (${record.turns.length} snimaka). Snimak se pravi na kraju svakog poteza; trenutni potez se ne prikazuje dok se ne zavrsi. Predji misem preko grafikona za tacne vrednosti.`}
        />
        {record.turns.length === 0 ? (
          <section className="panel-card">
            <p className="muted-text">Jos nema zavrsenih poteza. Statistika se pojavljuje posle prvog sledeceg poteza.</p>
          </section>
        ) : (
          <>
            <EconomyTabs
              tabs={[
                { key: 'states', label: 'Drzave', count: record.states.length },
                { key: 'armies', label: 'Vojske', count: record.armies.length }
              ]}
              activeKey={activeTab}
              onChange={(key) => setSearchParams(key === 'states' ? {} : { tab: key })}
            />
            {activeTab === 'states'
              ? <StatisticsStatesPanel turns={record.turns} states={record.states} categories={record.categories} />
              : <StatisticsArmiesPanel turns={record.turns} armies={record.armies} categories={record.categories} />}
          </>
        )}
      </div>
    </div>
  );
}

export default SimulationStatisticsPage;
