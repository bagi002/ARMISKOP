import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { fetchSimulationMap } from '../api/simulationMapApi';
import LegacyMapCreator from '../components/map/LegacyMapCreator';
import SimulationMapView from '../components/map/SimulationMapView';
import { EmptyState, LoadingState, GameButton, GamePanel } from '../components/ui';

// Mapa kao glavni ekran (REQ-SW-586, UI-05): zauzima cijeli prostor ljuske; ime partije je u HUD-u.
// Klik na grad ili drzavu otvara plutajuci panel (stranica grada je dugme "Otvori grad").
function SimulationMapPage() {
  const { simulationId } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [record, setRecord] = useState(null);
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let isActive = true;
    fetchSimulationMap(simulationId)
      .then((mapResponse) => isActive && setRecord(mapResponse))
      .catch((loadError) => isActive && setError(loadError.message));
    return () => {
      isActive = false;
    };
  }, [simulationId]);

  if (error) {
    return (
      <EmptyState title="Mapa nije dostupna" message={error}
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na srediste</GameButton>} />
    );
  }
  if (!record) return <LoadingState message="Ucitavanje mape..." />;

  if (!record.map) {
    return (
      <GamePanel eyebrow="Mapa" title="Ova partija jos nema mapu" className="map-empty-panel" data-tour="page-map">
        {isCreating ? (
          <LegacyMapCreator simulationId={simulationId} states={record.states} onCreated={setRecord} />
        ) : (
          <>
            <p className="map-float-note">Napravi mapu od trenutnih teritorija drzava; drzave rasporedjujes istim alatom kao u editoru mapa.</p>
            <GameButton variant="primary" onClick={() => setIsCreating(true)}>Napravi mapu</GameButton>
          </>
        )}
      </GamePanel>
    );
  }

  return (
    <div className="map-screen" data-tour="page-map">
      <SimulationMapView
        key={simulationId}
        record={record}
        onBattleSelect={(battle) => navigate(`/simulations/${simulationId}/wars/${battle.warId}/battles/${battle.id}`)}
        simulationId={Number(simulationId)}
        onUnitsChange={(units) => setRecord((current) => ({ ...current, units }))}
        onAirBasesChange={(airBases, fog) => setRecord((current) => ({ ...current, airBases, ...(fog !== undefined ? { fog } : {}) }))}
        focusUnitId={searchParams.get('unit')}
      />
    </div>
  );
}

export default SimulationMapPage;
