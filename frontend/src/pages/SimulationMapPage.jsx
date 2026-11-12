import { useEffect, useState } from 'react';
import { useMultiplayer } from '../context/MultiplayerContext';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { cityPath } from '../utils/cityEconomyUi';
import { fetchSimulationById } from '../api/simulationsApi';
import { fetchSimulationMap } from '../api/simulationMapApi';
import SimulationSidebar from '../components/SimulationSidebar';
import LegacyMapCreator from '../components/map/LegacyMapCreator';
import SimulationMapView from '../components/map/SimulationMapView';

function SimulationMapPage() {
  const { simulationId } = useParams();
  const navigate = useNavigate();
  const { ownsState } = useMultiplayer();
  const [searchParams] = useSearchParams();
  const [simulation, setSimulation] = useState(null);
  const [record, setRecord] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let isActive = true;
    Promise.all([fetchSimulationById(simulationId), fetchSimulationMap(simulationId)])
      .then(([simulationResponse, mapResponse]) => {
        if (!isActive) return;
        setSimulation(simulationResponse);
        setRecord(mapResponse);
      })
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  if (error) {
    return (
      <section className="panel-card">
        <h1>Mapa nije dostupna</h1>
        <p className="form-message error">{error}</p>
        <Link to={`/simulations/${simulationId}`} className="button secondary">Nazad na pocetnu simulacije</Link>
      </section>
    );
  }

  if (!simulation || !record) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje mape...</p></section>;
  }

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulation.id} activeItem="map" />
      <div className="simulation-main-content">
        <section className="panel-card simulation-map-card">
          {record.map ? (
            <SimulationMapView
              record={record}
              title={`${simulation.name} - Mapa`}
              onCitySelect={(city) => (ownsState(city.stateId) ? navigate(cityPath(simulation.id, city.id)) : null)}
              onBattleSelect={(battle) => navigate(`/simulations/${simulation.id}/wars/${battle.warId}/battles/${battle.id}`)}
              simulationId={simulation.id}
              onUnitsChange={(units) => setRecord((current) => ({ ...current, units }))}
              onAirBasesChange={(airBases) => setRecord((current) => ({ ...current, airBases }))}
              focusUnitId={searchParams.get('unit')}
            />
          ) : null}
          {!record.map && !isCreating ? (
            <div className="map-empty-state">
              <h2>Ova simulacija jos nema mapu</h2>
              <p className="muted-text">
                Napravi mapu od trenutnih teritorija drzava. Rasporedices drzave istim alatom kao pri kreiranju simulacije.
              </p>
              <button type="button" className="button primary" onClick={() => setIsCreating(true)}>Napravi mapu</button>
            </div>
          ) : null}
          {!record.map && isCreating ? (
            <LegacyMapCreator simulationId={simulation.id} states={record.states} onCreated={setRecord} />
          ) : null}
        </section>
      </div>
    </div>
  );
}

export default SimulationMapPage;
