import { useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { createSimulationStateBudgetTransfer } from '../api/simulationsApi';
import { statePath } from '../utils/cityEconomyUi';
import { withReturnPath } from '../utils/cityReturnPath';
import { matchesDirectoryQuery } from '../utils/atlasDirectoryUi';
import { listPlayerVisibleStates } from '../utils/exileVisibilityUi';
import StateBudgetTransferModal from './StateBudgetTransferModal';
import StateBudgetTransfersPanel from './StateBudgetTransfersPanel';
import StateEditorModal from './StateEditorModal';
import { buildStateDebtSummaries, findStateDebtSummaryByStateId } from '../utils/stateDebtUi';
import { validateStateBudgetTransferDraft } from '../utils/stateBudgetTransfersUi';
import { createEditStateDraft, createEmptyStateDraft } from '../utils/simulationStatesUi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { GameButton, LockedAction } from './ui';
import { worldDirectoryReturn } from '../utils/worldDirectoryUi';
import WorldStatesDesk from './world/WorldStatesDesk';
import { announceProposal } from '../utils/multiplayerSeat';

function SimulationStatesView({
  simulation, simulationId,
  searchParams,
  setSearchParams,
  isCreateModalOpen,
  stateToEdit,
  createMemberOptions,
  editMemberOptions,
  isSaving,
  isDeleting,
  modalError,
  onOpenCreate,
  onCloseModals,
  onStateSelect,
  onCreateSubmit,
  onEditSubmit,
  onDeleteSubmit,
  onSimulationChange
}) {
  const { pathname } = useLocation();
  const multiplayer = useMultiplayer();
  const { mode, ownsState } = multiplayer;
  const states = useMemo(() => listPlayerVisibleStates(simulation.states, { mode, ownsState }), [simulation.states, mode, ownsState]);
  const query = searchParams.get('q') ?? '';
  const visibleStates = useMemo(() => states.filter((state) => matchesDirectoryQuery(query, state.name, state.confederationName)), [states, query]);
  const detailPath = (state) => withReturnPath(statePath(simulationId, state.id),
    worldDirectoryReturn(pathname, searchParams, state.id));
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isTransferSubmitting, setIsTransferSubmitting] = useState(false);
  const [transferError, setTransferError] = useState('');
  const transferRows = simulation.stateBudgetTransfers ?? [];
  const allStates = simulation.states ?? [];
  const stateDebtSummaries = useMemo(() => buildStateDebtSummaries(allStates, transferRows), [allStates, transferRows]);
  const selectedStateDebtSummary = useMemo(
    () => findStateDebtSummaryByStateId(stateDebtSummaries, stateToEdit?.id),
    [stateDebtSummaries, stateToEdit?.id]
  );

  const handleTransferSubmit = async (transferDraft) => {
    const validationError = validateStateBudgetTransferDraft(transferDraft);

    if (validationError) {
      setTransferError(validationError);
      return;
    }

    try {
      setIsTransferSubmitting(true);
      const simulationResponse = await createSimulationStateBudgetTransfer(simulationId, transferDraft);
      if (simulationResponse?.pendingConsent) announceProposal(simulationResponse.proposal);
      else onSimulationChange(simulationResponse);
      setIsTransferModalOpen(false);
      setTransferError('');
    } catch (error) {
      setTransferError(error.message);
    } finally {
      setIsTransferSubmitting(false);
    }
  };

  const ledger = (
    <StateBudgetTransfersPanel
      transfers={transferRows}
      debtSummaries={stateDebtSummaries}
      onDebtStateSelect={(stateId) => {
        const selectedState = allStates.find((state) => Number(state.id) === Number(stateId));
        if (selectedState && multiplayer.canUseGmTools) onStateSelect(selectedState);
      }}
    />
  );
  const actions = (
    <div className="states-hero-actions">
      <GameButton onClick={() => {
        setTransferError('');
        setIsTransferModalOpen(true);
      }}>Transfer budžeta</GameButton>
      {multiplayer.canUseGmTools ? (
        <GameButton variant="primary" onClick={onOpenCreate}>Kreiraj državu</GameButton>
      ) : <LockedAction size="normal">Kreiraj državu</LockedAction>}
    </div>
  );
  const registry = <WorldStatesDesk simulationId={simulationId} states={states} visibleStates={visibleStates} query={query} params={searchParams} setParams={setSearchParams}
      detailPath={detailPath} actions={actions} ledger={ledger} />;

  return (
    <div className="ks-world-directory-content">
      {registry}

      <StateEditorModal
        isOpen={isCreateModalOpen}
        mode="create"
        initialDraft={createEmptyStateDraft()}
        availableMemberStates={createMemberOptions}
        nationalities={simulation.nationalities}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onCreateSubmit}
      />

      <StateEditorModal
        simulationId={simulation.hasMap ? simulationId : null}
        isOpen={Boolean(stateToEdit)}
        mode="edit"
        initialDraft={stateToEdit ? createEditStateDraft(stateToEdit) : createEmptyStateDraft()}
        availableMemberStates={editMemberOptions}
        nationalities={simulation.nationalities}
        isSaving={isSaving}
        isDeleting={isDeleting}
        debtSummary={selectedStateDebtSummary}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onEditSubmit}
        onDelete={onDeleteSubmit}
      />

      <StateBudgetTransferModal
        isOpen={isTransferModalOpen}
        states={allStates}
        senderStates={allStates.filter((state) => multiplayer.ownsState(state.id))}
        isSubmitting={isTransferSubmitting}
        errorMessage={transferError}
        onClose={() => {
          setIsTransferModalOpen(false);
          setTransferError('');
        }}
        onSubmit={handleTransferSubmit}
      />
    </div>
  );
}

export default SimulationStatesView;
