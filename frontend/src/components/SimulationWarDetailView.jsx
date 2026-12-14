import PeaceAgreementModal from './PeaceAgreementModal';
import PeaceNegotiationPanel from './PeaceNegotiationPanel';
import { useMultiplayer } from '../context/MultiplayerContext';
import WarBattlesPanel from './WarBattlesPanel';
import WarDetailHeader from './WarDetailHeader';
import WarDetailTabs from './WarDetailTabs';
import WarMetricTiles from './WarMetricTiles';
import WarParticipantsModal from './WarParticipantsModal';
import WarPeacePanel from './WarPeacePanel';
import WarRenameModal from './WarRenameModal';
import WarSidesPanel from './WarSidesPanel';
import WarTimelinePanel from './WarTimelinePanel';
import UprisingMediationPanel from './UprisingMediationPanel';
import { formatPoints, formatTerritory, formatWarDate } from '../utils/simulationWarsUi';
import { orderWarBattles } from '../utils/warHubUi';
import { GamePanel } from './ui';

function WarDetailModals({ detail, modal, isSaving, actions, usesSeats }) {
  const { war, sides, activeBattles, availableParticipantOptions, confederationMembers } = detail;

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

  // Kontra-ponuda (REQ-SW-609): carobnjak pocinje od uslova tekuce runde.
  if (modal.name === 'counter' && modal.negotiation) {
    const round = modal.negotiation.rounds[modal.negotiation.rounds.length - 1];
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
        onSubmit={(payload) => actions.counterPeace(modal.negotiation.id, payload)}
        purpose="counter"
        initialBody={round?.body ?? null}
      />
    );
  }

  if (modal.name === 'peace') {
    return (
      <PeaceAgreementModal
        purpose={usesSeats ? 'propose' : 'sign'}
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

function SimulationWarDetailView({ detail, activeTab, modal, isSaving, actions, negotiations }) {
  const { simulation, war, sides, activeBattles, completedBattles, peaceAgreements, timeline } = detail;
  const multiplayer = useMultiplayer();
  const participants = [...sides.A.participants, ...sides.B.participants];
  const ownedStateIds = new Set((multiplayer.ownedStates ?? []).map((state) => Number(state.id)));
  const tabs = [
    { key: 'overview', label: 'Pregled' },
    { key: 'battles', label: 'Bitke', count: activeBattles.length + completedBattles.length, alert: activeBattles.length ? `${activeBattles.length} u toku` : '' },
    ...(multiplayer.usesSeats ? [{ key: 'negotiations', label: 'Pregovori', count: negotiations?.openCount ?? 0 }] : []),
    { key: 'peace', label: 'Mirovni sporazumi', count: peaceAgreements.length },
    { key: 'timeline', label: 'Hronologija', count: timeline.length }
  ];

  return (
    <div className="dossier-page war-room">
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

        <GamePanel chamfered={false} className="war-detail-body">
          <WarDetailTabs tabs={tabs} activeTab={activeTab} onSelect={actions.setActiveTab} />

          {activeTab === 'overview' ? (
            <>
              <WarSidesPanel sides={sides} leadingSide={war.leadingSide} />
              <UprisingMediationPanel mediation={detail.uprisingMediation} ownedStateIds={ownedStateIds}
                isSaving={isSaving} error={modal.name ? '' : modal.error} onPropose={actions.mediateUprising} />
            </>
          ) : null}

          {activeTab === 'battles' ? (
            <WarBattlesPanel
              battles={orderWarBattles(activeBattles, completedBattles, multiplayer.usesSeats ? ownedStateIds : null)}
              simulationId={simulation.id}
              warId={war.id}
              emptyTitle="Nema bitaka."
              emptyHint={
                war.status === 'active'
                  ? war.activeCeasefire
                    ? `Nove bitke su blokirane do ${formatWarDate(war.activeCeasefire.ceasefireUntilYear, war.activeCeasefire.ceasefireUntilMonth)}.`
                    : 'Bitka nastaje kada se jedinice strana sretnu na mapi.'
                  : 'Rat je zavrsen bez bitaka.'
              }
            />
          ) : null}

          {activeTab === 'negotiations' && negotiations ? (
            <PeaceNegotiationPanel negotiations={negotiations.negotiations} error={negotiations.error} participants={participants}
              players={multiplayer.players ?? []} busyId={negotiations.busyId} onAction={negotiations.act}
              onCounter={(negotiation) => actions.openModal('counter', { negotiation })} />
          ) : null}

          {activeTab === 'peace' ? <WarPeacePanel simulationId={simulation.id} peaceAgreements={peaceAgreements} secessionOutcome={war.independenceCrisis?.warOutcome} /> : null}

          {activeTab === 'timeline' ? <WarTimelinePanel timeline={timeline} /> : null}
        </GamePanel>

      <WarDetailModals detail={detail} modal={modal} isSaving={isSaving} actions={actions} usesSeats={multiplayer.usesSeats} />
    </div>
  );
}

export default SimulationWarDetailView;
