import ArmyEditorModal from './ArmyEditorModal';
import PageHero from './PageHero';
import SimulationArmiesTable from './SimulationArmiesTable';
import SimulationSidebar from './SimulationSidebar';
import { createEmptyArmyDraft } from '../utils/simulationArmiesUi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { buildSimulationCrumbs } from '../utils/simulationNavigation';

function SimulationArmiesView({
  simulation,
  simulationId,
  armies,
  sortConfig,
  isCreateModalOpen,
  isSaving,
  modalError,
  onSortChange,
  onArmySelect,
  onOpenCreate,
  onCloseCreate,
  onCreateSubmit
}) {
  const { ownsState } = useMultiplayer();
  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="armies" />

      <div className="simulation-main-content">
        <PageHero
          title="Vojske"
          crumbs={buildSimulationCrumbs(simulationId, simulation.name, 'armies')}
          description="Pregled svih vojski u simulaciji. Klik na vojsku otvara njenu strukturu i organizaciju."
          titleAction={
            <button type="button" className="button primary" onClick={onOpenCreate}>
              Kreiraj vojsku
            </button>
          }
        />

        <section className="panel-card armies-overview-card">
          <div className="armies-toolbar">
            <p className="muted-text armies-toolbar-note">
              Ukupno vojski: <strong>{armies.length}</strong>
            </p>
          </div>

          <SimulationArmiesTable armies={armies} sortConfig={sortConfig} onSortChange={onSortChange} onArmySelect={onArmySelect} />
        </section>
      </div>

      <ArmyEditorModal
        isOpen={isCreateModalOpen}
        initialDraft={createEmptyArmyDraft()}
        states={simulation.states.filter((state) => ownsState(state.id))}
        isSaving={isSaving}
        errorMessage={modalError}
        onClose={onCloseCreate}
        onSubmit={onCreateSubmit}
      />
    </div>
  );
}

export default SimulationArmiesView;
