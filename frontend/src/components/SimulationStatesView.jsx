import PageHero from './PageHero';
import SimulationSidebar from './SimulationSidebar';
import SimulationStatesTable from './SimulationStatesTable';
import StateEditorModal from './StateEditorModal';
import { createEditStateDraft, createEmptyStateDraft } from '../utils/simulationStatesUi';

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
  modalError,
  onSortChange,
  onOpenCreate,
  onCloseModals,
  onStateSelect,
  onCreateSubmit,
  onEditSubmit
}) {
  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="states" />

      <div className="simulation-main-content">
        <PageHero
          title={`${simulation.name} - Drzave u simulaciji`}
          description="Pregled svih drzava i konfederacija. Klik na red otvara uredjivanje."
          titleAction={
            <button type="button" className="button primary" onClick={onOpenCreate}>
              Kreiraj drzavu
            </button>
          }
        />

        <section className="panel-card states-overview-card">
          <div className="states-legend">
            <span className="state-badge confederation">Konfederacija</span>
            <span className="state-badge member">Clanica konfederacije</span>
          </div>

          <SimulationStatesTable
            states={sortedStates}
            sortConfig={sortConfig}
            onSortChange={onSortChange}
            onStateSelect={onStateSelect}
          />
        </section>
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
        isOpen={Boolean(stateToEdit)}
        mode="edit"
        initialDraft={stateToEdit ? createEditStateDraft(stateToEdit) : createEmptyStateDraft()}
        availableMemberStates={editMemberOptions}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseModals}
        onSubmit={onEditSubmit}
      />
    </div>
  );
}

export default SimulationStatesView;
