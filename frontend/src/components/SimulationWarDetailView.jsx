import { useId } from 'react';
import PeaceNegotiationPanel from './PeaceNegotiationPanel';
import { useMultiplayer } from '../context/MultiplayerContext';
import WarBattlesPanel from './WarBattlesPanel';
import WarDetailHeader from './WarDetailHeader';
import WarDetailTabs from './WarDetailTabs';
import WarPeacePanel from './WarPeacePanel';
import WarSidesPanel from './WarSidesPanel';
import WarTimelinePanel from './WarTimelinePanel';
import UprisingMediationPanel from './UprisingMediationPanel';
import WarDetailModals from './war/WarDetailModals';
import { formatWarDate } from '../utils/simulationWarsUi';
import { orderWarBattles } from '../utils/warHubUi';
import { GamePanel, GameTabPanels } from './ui';

function battlesEmptyHint(war) {
  if (war.status !== 'active') return 'Rat je završen bez bitaka.';
  if (war.activeCeasefire) {
    return `Nove bitke su blokirane do ${formatWarDate(war.activeCeasefire.ceasefireUntilYear, war.activeCeasefire.ceasefireUntilMonth)}.`;
  }
  return 'Bitka nastaje kada se jedinice zaraćenih strana sretnu na mapi.';
}

// Detalj rata u varijanti Štab (REQ-SW-590, REQ-SW-609, REQ-SW-958): sažeto zaglavlje sa putanjom i činjenicama,
// zatim tabovi Pregled / Bitke / Pregovori / Mirovni sporazumi / Hronologija u jednom glavnom panelu.
// ?tab=negotiations sa Središta i ?peace=1 iz ratne sobe bitke obrađuje SimulationWarDetailPage.
function SimulationWarDetailView({ detail, activeTab, modal, isSaving, actions, negotiations }) {
  const { simulation, war, sides, activeBattles, completedBattles, peaceAgreements, timeline } = detail;
  const groupId = useId();
  const multiplayer = useMultiplayer();
  const participants = [...sides.A.participants, ...sides.B.participants];
  const ownedStateIds = new Set((multiplayer.ownedStates ?? []).map((state) => Number(state.id)));
  const awaitingMe = (negotiations?.negotiations ?? []).filter((entry) => entry.status === 'open' && entry.actions?.awaitingMe).length;
  const tabs = [
    { key: 'overview', label: 'Pregled' },
    { key: 'battles', label: 'Bitke', count: activeBattles.length + completedBattles.length, alert: activeBattles.length ? `${activeBattles.length} u toku` : '' },
    ...(multiplayer.usesSeats ? [{ key: 'negotiations', label: 'Pregovori', count: negotiations?.openCount ?? 0, alert: awaitingMe ? 'čeka tvoj odgovor' : '' }] : []),
    { key: 'peace', label: 'Mirovni sporazumi', count: peaceAgreements.length },
    { key: 'timeline', label: 'Hronologija', count: timeline.length }
  ];

  return (
    <div className="war-command-page">
      <WarDetailHeader simulationId={simulation.id} war={war} sides={sides} activeBattles={activeBattles}
        completedBattles={completedBattles} onOpenModal={actions.openModal} />

      <WarDetailTabs tabs={tabs} groupId={groupId} activeTab={activeTab} onSelect={actions.setActiveTab} />

      <GamePanel main className="war-command-panel">
        <GameTabPanels tabs={tabs} groupId={groupId} activeKey={activeTab} className="war-command-tabpanel">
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
              emptyTitle="Nema bitaka"
              emptyHint={battlesEmptyHint(war)}
            />
          ) : null}
          {activeTab === 'negotiations' && negotiations ? (
            <PeaceNegotiationPanel negotiations={negotiations.negotiations} error={negotiations.error} participants={participants}
              players={multiplayer.players ?? []} busyId={negotiations.busyId} onAction={negotiations.act} onRetry={negotiations.reload}
              onCounter={(negotiation) => actions.openModal('counter', { negotiation })} />
          ) : null}
          {activeTab === 'peace' ? <WarPeacePanel simulationId={simulation.id} peaceAgreements={peaceAgreements} secessionOutcome={war.independenceCrisis?.warOutcome} /> : null}
          {activeTab === 'timeline' ? <WarTimelinePanel timeline={timeline} /> : null}
        </GameTabPanels>
      </GamePanel>

      <WarDetailModals detail={detail} modal={modal} isSaving={isSaving} actions={actions} usesSeats={multiplayer.usesSeats} />
    </div>
  );
}

export default SimulationWarDetailView;
