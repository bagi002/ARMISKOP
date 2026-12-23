import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import useUiModule from '../hooks/useUiModule';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import EntryLoadingStatus from '../components/home/EntryLoadingStatus';
import { StyleScope } from '../components/komanda';
import { withReturnPath } from '../utils/cityReturnPath';
import useScreenRecord from '../hooks/useScreenRecord';
import { screenRecords } from '../utils/screenRecords';
import LegacyMapCreator from '../components/map/LegacyMapCreator';
import SimulationMapView from '../components/map/SimulationMapView';
import { ErrorState, GameButton, GamePanel, LoadingState } from '../components/ui';

// Mapa kao glavni ekran (REQ-SW-586, UI-05): zauzima cijeli prostor ljuske; ime partije je u HUD-u.
// Klik na grad ili drzavu otvara desni detalj (stranica grada je dugme "Otvori grad"). Ucitavanje, greska i partija bez mape su
// zasebna stanja sa ponovnim pokusajem i putem na Srediste (REQ-SW-955).
function SimulationMapWorkspace({ simulationId }) {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const desk = useUiModule('map');
  usePublishDeskShell(desk);
  const { record, setRecord, loadRecord } = useScreenRecord(screenRecords.map(simulationId));
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const [isLoading, setLoading] = useState(true);

  useEffect(() => {
    let isActive = true;
    setLoading(true);
    loadRecord()
      .then((mapResponse) => {
        if (!isActive) return;
        setRecord(mapResponse);
        setError('');
      })
      .catch((loadError) => isActive && setError(loadError.message))
      .finally(() => isActive && setLoading(false));
    return () => {
      isActive = false;
    };
  }, [attempt, loadRecord, setRecord]);

  if (error) {
    return (
      <StyleScope active={desk} className={desk ? 'ks-pending' : 'map-page-state'} data-tour="page-map">
        <ErrorState title="Mapa nije učitana" message={error} onRetry={() => setAttempt((value) => value + 1)} isRetrying={isLoading}
          action={<GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>} />
      </StyleScope>
    );
  }
  if (!record) {
    return (
      <StyleScope active={desk} className={desk ? 'ks-pending' : 'map-page-state'} data-tour="page-map">
        {desk ? <EntryLoadingStatus message="Učitavanje mape…" /> : <LoadingState message="Učitavanje mape…" />}
      </StyleScope>
    );
  }

  if (!record.map) {
    return (
      <StyleScope active={desk} className={desk ? 'ks-pending ks-map-empty' : 'map-page-state'} data-tour="page-map">
        <GamePanel main title="Ova partija još nema mapu" className="map-empty-panel">
          {isCreating ? (
            <LegacyMapCreator simulationId={simulationId} states={record.states} onCreated={setRecord} />
          ) : (
            <>
              <p>Napravi mapu od trenutnih teritorija država. Države raspoređuješ istim alatom kao u editoru mapa.</p>
              <div className="map-empty-actions">
                <GameButton variant="primary" onClick={() => setIsCreating(true)}>Napravi mapu</GameButton>
                <GameButton variant="ghost" to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>
              </div>
            </>
          )}
        </GamePanel>
      </StyleScope>
    );
  }

  return (
    <StyleScope active={desk} className={`map-screen${desk ? ' ks-map-screen' : ''}`} data-tour="page-map">
      <SimulationMapView
        key={simulationId}
        record={record} desk={desk}
        onBattleSelect={(battle, returnTo) => navigate(withReturnPath(`/simulations/${simulationId}/wars/${battle.warId}/battles/${battle.id}`, returnTo))}
        simulationId={Number(simulationId)}
        onUnitsChange={(units) => setRecord((current) => ({ ...current, units }))}
        onAirBasesChange={(airBases, fog) => setRecord((current) => ({ ...current, airBases, ...(fog !== undefined ? { fog } : {}) }))}
        focusUnitId={searchParams.get('unit')}
        onMobilized={() => loadRecord().then(setRecord)}
      />
    </StyleScope>
  );
}

function SimulationMapPage() {
  const { simulationId } = useParams();
  return <SimulationMapWorkspace key={simulationId} simulationId={simulationId} />;
}

export default SimulationMapPage;
