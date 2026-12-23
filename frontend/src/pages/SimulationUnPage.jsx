import { useMultiplayer } from '../context/MultiplayerContext';
import { StyleScope } from '../components/komanda';
import useUiModule from '../hooks/useUiModule';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { screenRecords } from '../utils/screenRecords';
import useScreenRecord from '../hooks/useScreenRecord';
import SimulationUnView from '../components/SimulationUnView';
import { EmptyState, ErrorState, LoadingState, GameButton } from '../components/ui';
import useSimulationUnActions from '../hooks/useSimulationUnActions';

// UN stranica (REQ-SW-208, REQ-SW-591): ucitavanje i prazno stanje u stilu igre.
function UnWorkspace({ simulationId, desk }) {
  const multiplayer = useMultiplayer();
  const { record: simulation, setRecord: setSimulation, loadRecord } = useScreenRecord(screenRecords.simulation(simulationId));
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
  const unActions = useSimulationUnActions(simulationId, setSimulation);

  useEffect(() => {
    let isActive = true;
    setIsLoading(true);
    setError('');
    loadRecord()
      .then((response) => isActive && setSimulation(response))
      .catch((loadError) => isActive && setError(loadError.message))
      .finally(() => isActive && setIsLoading(false));
    return () => {
      isActive = false;
    };
  }, [simulationId, attempt]);

  if (desk && multiplayer.loadError) return <ErrorState title="UN uloga nije učitana" message={multiplayer.loadError} onRetry={multiplayer.reloadOwnership} />;
  if ((isLoading && !simulation) || (desk && multiplayer.isLoading)) return <LoadingState message="Učitavanje UN modula…" />;
  if (error) return <ErrorState title="UN modul nije dostupan" message={error}
    onRetry={() => setAttempt((current) => current + 1)} />;
  if (!simulation?.unOrganization) {
    return (
      <EmptyState
        title="UN modul nije dostupan"
        message="Partija još nema organizaciju Ujedinjenih nacija."
        action={<GameButton to={`/simulations/${simulationId}`}>Nazad na Središte</GameButton>}
      />
    );
  }

  return <SimulationUnView desk={desk} simulation={simulation} simulationId={simulationId} unActions={unActions} />;
}

function SimulationUnPage() {
  const { simulationId } = useParams();
  const desk = useUiModule('un');
  usePublishDeskShell(desk);
  return <StyleScope active={desk} className={desk ? 'ks-un-screen' : ''}><UnWorkspace key={simulationId} simulationId={simulationId} desk={desk} /></StyleScope>;
}

export default SimulationUnPage;
