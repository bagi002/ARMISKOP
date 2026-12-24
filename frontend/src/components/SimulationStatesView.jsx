import { useMemo, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { createSimulationStateBudgetTransfer } from '../api/simulationsApi';
import { statePath } from '../utils/cityEconomyUi';
import { withReturnPath } from '../utils/cityReturnPath';
import { withParam } from '../utils/engineerFilters';
import { matchesDirectoryQuery } from '../utils/atlasDirectoryUi';
import { listPlayerVisibleStates } from '../utils/exileVisibilityUi';
import StateBudgetTransferModal from './StateBudgetTransferModal';
import StateBudgetTransfersPanel from './StateBudgetTransfersPanel';
import SimulationStatesTable from './SimulationStatesTable';
import StateEditorModal from './StateEditorModal';
import { buildStateDebtSummaries, findStateDebtSummaryByStateId } from '../utils/stateDebtUi';
import { validateStateBudgetTransferDraft } from '../utils/stateBudgetTransfersUi';
import { createEditStateDraft, createEmptyStateDraft } from '../utils/simulationStatesUi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { GameButton, GamePanel, LockedAction, SectionHeader, StatTile } from './ui';
import { worldDirectoryReturn } from '../utils/worldDirectoryUi';
import WorldStatesDesk from './world/WorldStatesDesk';
import { announceProposal } from '../utils/multiplayerSeat';

function SimulationStatesView({
  simulation, desk = false,
  simulationId,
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
  const navigate = useNavigate();
  const { pathname, search } = useLocation();
  const multiplayer = useMultiplayer();
  const { mode, ownsState } = multiplayer;
  const states = useMemo(() => listPlayerVisibleStates(simulation.states, { mode, ownsState }), [simulation.states, mode, ownsState]);
  const query = searchParams.get('q') ?? '';
  const visibleStates = useMemo(() => states.filter((state) => matchesDirectoryQuery(query, state.name, state.confederationName)), [states, query]);
  const detailPath = (state) => withReturnPath(statePath(simulationId, state.id),
    desk ? worldDirectoryReturn(pathname, searchParams, state.id) : pathname + search);
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isTransferSubmitting, setIsTransferSubmitting] = useState(false);
  const [transferError, setTransferError] = useState('');
  const confederationCount = states.filter((state) => state.isConfederation).length;
  const memberStatesCount = states.filter((state) => !state.isConfederation && Boolean(state.confederationId)).length;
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
  const registry = desk ? (
    <WorldStatesDesk simulationId={simulationId} states={states} visibleStates={visibleStates} query={query} params={searchParams} setParams={setSearchParams}
      detailPath={detailPath} actions={actions} ledger={ledger} />
  ) : (
    <>
      <SectionHeader as="h1"
        title="Države"
        description={
          multiplayer.usesSeats
            ? 'Svoje države otvaraš za upravljanje. Za ostale je dostupan diplomatski pregled.'
            : 'Pregled država i konfederacija u partiji.'
        }
        actions={actions}
      />

      <div className="dossier-tiles">
        <StatTile label="Države" value={states.length} />
        <StatTile label="Konfederacije" value={confederationCount} />
        <StatTile label="Članice konfederacija" value={memberStatesCount} />
      </div>
      <GamePanel chamfered={false}>
        <div className="dossier-toolbar">
          <input type="search" className="dossier-search" aria-label="Pretraga država"
            placeholder="Traži državu ili konfederaciju" value={query}
            onChange={(event) => setSearchParams((current) => withParam(current, 'q', event.target.value), { replace: true })} />
          <span className="dossier-count" role="status">{visibleStates.length} od {states.length} država</span>
        </div>
        <SimulationStatesTable
          states={visibleStates} allStates={states} searchParams={searchParams} setSearchParams={setSearchParams}
          detailPath={detailPath} onStateOpen={(state) => navigate(detailPath(state))}
        />
      </GamePanel>

      {ledger}
    </>
  );

  return (
    <div className={desk ? 'ks-world-directory-content' : 'dossier-page'}>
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
