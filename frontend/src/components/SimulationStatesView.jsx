import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSimulationStateBudgetTransfer } from '../api/simulationsApi';
import { statePath } from '../utils/cityEconomyUi';
import PageHero from './PageHero';
import StateBudgetTransferModal from './StateBudgetTransferModal';
import StateBudgetTransfersPanel from './StateBudgetTransfersPanel';
import SimulationStatesTable from './SimulationStatesTable';
import StateEditorModal from './StateEditorModal';
import { buildStateDebtSummaries, findStateDebtSummaryByStateId } from '../utils/stateDebtUi';
import { validateStateBudgetTransferDraft } from '../utils/stateBudgetTransfersUi';
import { createEditStateDraft, createEmptyStateDraft } from '../utils/simulationStatesUi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { GameButton, LockedAction } from './ui';
import { announceProposal } from '../utils/multiplayerSeat';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';

function SimulationStatesView({
  simulation,
  simulationId,
  sortedStates,
  sortConfig,
  isCreateModalOpen,
  stateToEdit,
  createMemberOptions,
  editMemberOptions,
  isSaving,
  isDeleting,
  modalError,
  onSortChange,
  onOpenCreate,
  onCloseModals,
  onStateSelect,
  onCreateSubmit,
  onEditSubmit,
  onDeleteSubmit,
  onSimulationChange
}) {
  const navigate = useNavigate();
  const multiplayer = useMultiplayer();
  const [isTransferModalOpen, setIsTransferModalOpen] = useState(false);
  const [isTransferSubmitting, setIsTransferSubmitting] = useState(false);
  const [transferError, setTransferError] = useState('');
  const confederationCount = sortedStates.filter((state) => state.isConfederation).length;
  const memberStatesCount = sortedStates.filter((state) => !state.isConfederation && Boolean(state.confederationId)).length;
  const transferRows = simulation.stateBudgetTransfers ?? [];
  const stateDebtSummaries = useMemo(() => buildStateDebtSummaries(sortedStates, transferRows), [sortedStates, transferRows]);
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

  return (
    <div className="simulation-home-layout">
      <div className="simulation-main-content">
        <PageHero
          title="Drzave"
          crumbs={buildSimulationCrumbs(simulationId, simulation.name, 'states')}
          description={
            multiplayer.usesSeats
              ? 'Klik na svoju drzavu otvara Moju drzavu; klik na tudju otvara diplomatski pregled (odnosi, ugovori, snaga).'
              : 'Pregled svih drzava i konfederacija. Klik na red otvara stranicu drzave; dugme Uredi menja podatke (GM).'
          }
          titleAction={
            <div className="states-hero-actions">
              <GameButton onClick={() => {
                  setTransferError('');
                  setIsTransferModalOpen(true);
                }}
              >
                Transfer budzeta
              </GameButton>
              {multiplayer.canUseGmTools ? (
                <GameButton variant="primary" onClick={onOpenCreate}>Kreiraj drzavu</GameButton>
              ) : <LockedAction size="normal">Kreiraj drzavu</LockedAction>}
            </div>
          }
        />

        <section className="panel-card states-overview-card">
          <div className="states-toolbar">
            <p className="ui-muted">
              Ukupno drzava: <strong>{sortedStates.length}</strong>
            </p>
            <p className="ui-muted">
              Konfederacija: <strong>{confederationCount}</strong>
            </p>
            <p className="ui-muted">
              Clanica konfederacija: <strong>{memberStatesCount}</strong>
            </p>
          </div>

          <div className="states-legend">
            <span className="state-badge confederation-affiliation">Konfederacija</span>
            <span className="state-badge ai-governed">AI</span>
            <p className="ui-muted">
              Tag konfederacije i njenih clanica je iste boje. Oznaka AI = premijer i ministri imaju sve opcije ukljucene.
            </p>
          </div>

          <SimulationStatesTable
            states={sortedStates}
            sortConfig={sortConfig}
            onSortChange={onSortChange}
            onStateOpen={(state) => navigate(statePath(simulationId, state.id))}
          />
        </section>

        <StateBudgetTransfersPanel
          transfers={transferRows}
          debtSummaries={stateDebtSummaries}
          onDebtStateSelect={(stateId) => {
            const selectedState = sortedStates.find((state) => Number(state.id) === Number(stateId));

            if (selectedState && multiplayer.canUseGmTools) {
              onStateSelect(selectedState);
            }
          }}
        />
      </div>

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
        states={sortedStates}
        senderStates={sortedStates.filter((state) => multiplayer.ownsState(state.id))}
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
