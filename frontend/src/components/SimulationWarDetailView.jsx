import BattleWizardModal from './BattleWizardModal';
import PeaceAgreementModal from './PeaceAgreementModal';
import SimulationSidebar from './SimulationSidebar';
import WarBattlesPanel from './WarBattlesPanel';
import WarDetailHeader from './WarDetailHeader';
import WarDetailTabs from './WarDetailTabs';
import WarMetricTiles from './WarMetricTiles';
import WarParticipantsModal from './WarParticipantsModal';
import WarPeacePanel from './WarPeacePanel';
import WarRenameModal from './WarRenameModal';
import WarSidesPanel from './WarSidesPanel';
import WarTimelinePanel from './WarTimelinePanel';
import { formatPoints, formatTerritory, formatWarDate } from '../utils/simulationWarsUi';

function WarDetailModals({ detail, modal, isSaving, actions }) {
  const { war, sides, activeBattles, forces, territoryAvailability, availableParticipantOptions, confederationMembers } =
    detail;

  if (modal.name === 'battle') {
    return (
      <BattleWizardModal
        simulationId={detail.simulation.id}
        war={war}
        sides={sides}
        forces={forces}
        territoryAvailability={territoryAvailability}
        confederationMembers={confederationMembers}
        isSaving={isSaving}
        errorMessage={modal.error}
        conflictCode={modal.conflictCode}
        onClose={actions.closeModal}
        onSubmit={actions.createBattle}
      />
    );
  }

  if (modal.name === 'participants') {
    return (
      <WarParticipantsModal
        war={war}
        availableParticipantOptions={availableParticipantOptions}
        isSaving={isSaving}
        errorMessage={modal.error}
        onClose={actions.closeModal}
        onSubmit={actions.addParticipants}
      />
    );
  }

  if (modal.name === 'edit') {
    return (
      <WarRenameModal
        war={war}
        isSaving={isSaving}
        errorMessage={modal.error}
        onClose={actions.closeModal}
        onSubmit={actions.updateWar}
      />
    );
  }

  if (modal.name === 'peace') {
    return (
      <PeaceAgreementModal
        simulationId={detail.simulation.id}
        war={war}
        sides={sides}
        activeBattles={activeBattles}
        confederationMembers={confederationMembers}
        isSaving={isSaving}
        errorMessage={modal.error}
        onClose={actions.closeModal}
        onSubmit={actions.signPeaceAgreement}
      />
    );
  }

  return null;
}

function SimulationWarDetailView({ detail, activeTab, modal, isSaving, actions }) {
  const { simulation, war, sides, activeBattles, completedBattles, peaceAgreements, timeline } = detail;
  const tabs = [
    { key: 'overview', label: 'Pregled' },
    { key: 'active', label: 'Aktivne bitke', count: activeBattles.length },
    { key: 'completed', label: 'Zavrsene bitke', count: completedBattles.length },
    { key: 'peace', label: 'Mirovni sporazumi', count: peaceAgreements.length },
    { key: 'timeline', label: 'Hronologija', count: timeline.length }
  ];

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulation.id} activeItem="wars" />
      <div className="simulation-main-content">
        <WarDetailHeader
          simulationId={simulation.id}
          simulation={simulation}
          war={war}
          onOpenModal={actions.openModal}
        />

        <WarMetricTiles
          ariaLabel="Metrike rata"
          tiles={[
            {
              label: `Gubici - ${war.sideAName}`,
              value: `${sides.A.losses.quantity} kom.`,
              hint: `${formatPoints(sides.A.losses.points)} poena`,
              tone: 'side-a'
            },
            {
              label: `Gubici - ${war.sideBName}`,
              value: `${sides.B.losses.quantity} kom.`,
              hint: `${formatPoints(sides.B.losses.points)} poena`,
              tone: 'side-b'
            },
            {
              label: 'Neto teritorija strane A',
              value: formatTerritory(war.netTerritoryForSideA),
              hint: 'Zavrsene bitke i trenutni frontovi',
              tone: 'neutral'
            },
            {
              label: 'Aktivne bitke',
              value: activeBattles.length,
              hint: `${completedBattles.length} zavrsenih`,
              tone: 'attacker'
            }
          ]}
        />

        <section className="panel-card war-detail-body">
          <WarDetailTabs tabs={tabs} activeTab={activeTab} onSelect={actions.setActiveTab} />

          {activeTab === 'overview' ? <WarSidesPanel sides={sides} leadingSide={war.leadingSide} /> : null}

          {activeTab === 'active' ? (
            <WarBattlesPanel
              battles={activeBattles}
              simulationId={simulation.id}
              warId={war.id}
              emptyTitle="Nema aktivnih bitaka."
              emptyHint={
                war.status === 'active'
                  ? war.activeCeasefire
                    ? `Nove bitke su blokirane do ${formatWarDate(war.activeCeasefire.ceasefireUntilYear, war.activeCeasefire.ceasefireUntilMonth)}.`
                    : 'Pokreni bitku akcijom u zaglavlju rata.'
                  : 'Zavrsen rat vise ne moze imati aktivne bitke.'
              }
            />
          ) : null}

          {activeTab === 'completed' ? (
            <WarBattlesPanel
              battles={completedBattles}
              simulationId={simulation.id}
              warId={war.id}
              emptyTitle="Nema zavrsenih bitaka."
              emptyHint="Rezultati bitaka pojavice se ovde po njihovom zavrsetku."
            />
          ) : null}

          {activeTab === 'peace' ? <WarPeacePanel simulationId={simulation.id} peaceAgreements={peaceAgreements} /> : null}

          {activeTab === 'timeline' ? <WarTimelinePanel timeline={timeline} /> : null}
        </section>
      </div>

      <WarDetailModals detail={detail} modal={modal} isSaving={isSaving} actions={actions} />
    </div>
  );
}

export default SimulationWarDetailView;
