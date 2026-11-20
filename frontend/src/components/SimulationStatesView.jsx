import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { createSimulationStateBudgetTransfer } from '../api/simulationsApi';
import { statePath } from '../utils/cityEconomyUi';
import PageHero from './PageHero';
import SimulationSidebar from './SimulationSidebar';
import StateBudgetTransferModal from './StateBudgetTransferModal';
import StateBudgetTransfersPanel from './StateBudgetTransfersPanel';
import SimulationStatesTable from './SimulationStatesTable';
import StateEditorModal from './StateEditorModal';
import { buildStateDebtSummaries, findStateDebtSummaryByStateId } from '../utils/stateDebtUi';
import { validateStateBudgetTransferDraft } from '../utils/stateBudgetTransfersUi';
import { createEditStateDraft, createEmptyStateDraft } from '../utils/simulationStatesUi';
import { useMultiplayer } from '../context/MultiplayerContext';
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
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="states" />

      <div className="simulation-main-content">
        <PageHero
          title="Drzave"
          crumbs={buildSimulationCrumbs(simulationId, simulation.name, 'states')}
          description="Pregled svih drzava i konfederacija. Klik na red otvara stranicu drzave sa njenim gradovima, a dugme Uredi menja podatke drzave."
          titleAction={
            <div className="states-hero-actions">
              <button
                type="button"
                className="button secondary"
                onClick={() => {
                  setTransferError('');
                  setIsTransferModalOpen(true);
                }}
              >
                Transfer budzeta
              </button>
              {multiplayer.isMultiplayer ? null : (
                <button type="button" className="button primary" onClick={onOpenCreate}>Kreiraj drzavu</button>
              )}
            </div>
          }
        />

        <section className="panel-card states-overview-card">
          <div className="states-toolbar">
            <p className="muted-text">
              Ukupno drzava: <strong>{sortedStates.length}</strong>
            </p>
            <p className="muted-text">
              Konfederacija: <strong>{confederationCount}</strong>
            </p>
            <p className="muted-text">
              Clanica konfederacija: <strong>{memberStatesCount}</strong>
            </p>
          </div>

          <div className="states-legend">
            <span className="state-badge confederation-affiliation">Konfederacija</span>
            <span className="state-badge ai-governed">AI</span>
            <p className="muted-text">
              Tag konfederacije i njenih clanica je iste boje. Oznaka AI = premijer i ministri imaju sve opcije ukljucene.
            </p>
          </div>

          <SimulationStatesTable
            states={sortedStates}
            sortConfig={sortConfig}
            onSortChange={onSortChange}
            onStateOpen={(state) => (multiplayer.ownsState(state.id) ? navigate(statePath(simulationId, state.id)) : null)}
          />
        </section>

        <StateBudgetTransfersPanel
          transfers={transferRows}
          debtSummaries={stateDebtSummaries}
          onDebtStateSelect={(stateId) => {
            const selectedState = sortedStates.find((state) => Number(state.id) === Number(stateId));

            if (selectedState && !multiplayer.isMultiplayer) {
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
