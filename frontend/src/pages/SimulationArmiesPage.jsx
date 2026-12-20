import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { StyleScope } from '../components/komanda';
import { useMultiplayer } from '../context/MultiplayerContext';
import useUiModule from '../hooks/useUiModule';
import { usePublishDeskShell } from '../hooks/useShellStyle';
import { ViewState } from '../components/ui';
import { createSimulationArmy } from '../api/simulationsApi';
import SimulationArmiesView from '../components/SimulationArmiesView';
import useSimulationArmies from '../hooks/useSimulationArmies';
import { validateArmyDraft } from '../utils/simulationArmiesUi';
import { withReturnPath } from '../utils/cityReturnPath';

// Spisak vojski (REQ-SW-588, REQ-SW-957): učitavanje i greška sa ponovnim pokušajem kroz ViewState;
// prazan spisak je u tabeli, jer i tada ostaje "Kreiraj vojsku".
function ArmyRegistryPage({ simulationId }) {
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const { isLoading: isLoadingOwnership, loadError, isReloading, reloadOwnership } = useMultiplayer();
  const desk = useUiModule('armies');
  usePublishDeskShell(desk);
  const { simulation, setSimulation, isLoading, error, reload } = useSimulationArmies(simulationId);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [modalError, setModalError] = useState('');

  // Boja drzave za kolonu "Drzava"; sortiranje radi DataTable (REQ-SW-588).
  const armies = useMemo(() => {
    const colors = new Map((simulation?.states ?? []).map((state) => [Number(state.id), state.color]));
    return (simulation?.armies ?? []).map((army) => ({ ...army, stateColor: colors.get(Number(army.stateId)) ?? null }));
  }, [simulation]);

  const closeCreateModal = () => {
    setIsCreateModalOpen(false);
    setModalError('');
  };

  const handleCreateSubmit = async (draft) => {
    const validationError = validateArmyDraft(draft, simulation?.armies ?? []);

    if (validationError) {
      setModalError(validationError);
      return;
    }

    try {
      setIsSaving(true);
      const response = await createSimulationArmy(simulationId, draft);
      setSimulation(response);
      closeCreateModal();
    } catch (saveError) {
      setModalError(saveError.message);
    } finally {
      setIsSaving(false);
    }
  };

  const retry = () => {
    if (loadError) reloadOwnership();
    if (error) reload();
  };

  return (
    <StyleScope active={desk} className={desk ? 'ks-army-screen' : ''}>
      <ViewState isLoading={isLoading || (isLoadingOwnership && !loadError) || isReloading} error={error || loadError} hasData={Boolean(simulation && !isLoadingOwnership)}
        isEmpty={!simulation} onRetry={retry} loadingMessage="Učitavanje vojski…" errorTitle="Vojske nisu dostupne">
        {() => (
          <SimulationArmiesView
            simulation={simulation}
            armies={armies} desk={desk}
            isCreateModalOpen={isCreateModalOpen}
            isSaving={isSaving}
            modalError={modalError}
            onArmyOpen={(army) => navigate(withReturnPath(`/simulations/${simulationId}/armies/${army.id}`, pathname + search))}
            onOpenCreate={() => {
              setModalError('');
              setIsCreateModalOpen(true);
            }}
            onCloseCreate={closeCreateModal}
            onCreateSubmit={handleCreateSubmit}
          />
        )}
      </ViewState>
    </StyleScope>
  );
}

function SimulationArmiesPage() {
  const { simulationId } = useParams();
  return <ArmyRegistryPage key={simulationId} simulationId={simulationId} />;
}

export default SimulationArmiesPage;
