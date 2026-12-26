import { useId } from 'react';
import PeaceNegotiationPanel from './PeaceNegotiationPanel';
import { useMultiplayer } from '../context/MultiplayerContext';
import WarBattlesPanel from './WarBattlesPanel';
import WarDetailHeader from './WarDetailHeader';
import WarDetailTabs from './WarDetailTabs';
import UprisingMediationPanel from './UprisingMediationPanel';
import WarCourse from './war/WarCourse';
import WarReports from './war/WarReports';
import WarSidesTable from './war/WarSidesTable';
import WarDetailModals from './war/WarDetailModals';
import { formatWarDate } from '../utils/simulationWarsUi';
import { resolveWarSideColor } from '../utils/warRoomUi';
import { orderWarBattles } from '../utils/warHubUi';
import { GamePanel, GameTabPanels } from './ui';

function battlesEmptyHint(war) {
  if (war.status !== 'active') return 'Rat je završen bez bitaka.';
  if (war.activeCeasefire) {
    return `Nove bitke su blokirane do ${formatWarDate(war.activeCeasefire.ceasefireUntilYear, war.activeCeasefire.ceasefireUntilMonth)}.`;
  }
  return 'Bitka nastaje kada se jedinice zaraćenih strana sretnu na mapi.';
}

// Detalj rata (REQ-SW-590, REQ-SW-609, REQ-SW-958): sažeto zaglavlje sa putanjom i činjenicama,
// zatim tabovi Pregled / Bitke / Pregovori / Arhiva u jednom glavnom panelu.
// ?tab=negotiations sa Središta i ?peace=1 iz ratne sobe bitke obrađuje SimulationWarDetailPage.
function SimulationWarDetailView({ detail, activeTab, modal, isSaving, actions, negotiations }) {
  const { simulation, war, sides, activeBattles, completedBattles, peaceAgreements } = detail;
  const groupId = useId();
  const multiplayer = useMultiplayer();
  const sideColors = { A: resolveWarSideColor(sides.A.participants, 'A'), B: resolveWarSideColor(sides.B.participants, 'B') };
  const participants = [...sides.A.participants, ...sides.B.participants];
  const ownedStateIds = new Set((multiplayer.ownedStates ?? []).map((state) => Number(state.id)));
  const awaitingMe = (negotiations?.negotiations ?? []).filter((entry) => entry.status === 'open' && entry.actions?.awaitingMe).length;
  const orderedActiveBattles = orderWarBattles(activeBattles, [], multiplayer.usesSeats ? ownedStateIds : null);
  const orderedReports = orderWarBattles([], completedBattles, multiplayer.usesSeats ? ownedStateIds : null);
  const tab = ['peace', 'timeline'].includes(activeTab) ? 'reports' : activeTab;
  const tabs = [
    { key: 'overview', label: 'Pregled' },
    { key: 'battles', label: 'Bitke u toku', count: activeBattles.length },
    ...(multiplayer.usesSeats ? [{ key: 'negotiations', label: 'Pregovori', count: negotiations?.openCount ?? 0, alert: awaitingMe ? 'čeka tvoj odgovor' : '' }] : []),
    { key: 'reports', label: 'Arhiva', count: completedBattles.length + peaceAgreements.length }
  ];

  const navigation = <WarDetailTabs tabs={tabs} groupId={groupId} activeTab={tab} onSelect={actions.setActiveTab} />;

  return (
    <div className="war-command-page ks-war-command">
      <WarDetailHeader simulationId={simulation.id} war={war} sides={sides} activeBattles={activeBattles}
        completedBattles={completedBattles} onOpenModal={actions.openModal} tabs={navigation} />

      <GamePanel main className="war-command-panel">
        <GameTabPanels tabs={tabs} groupId={groupId} activeKey={tab} className="war-command-tabpanel">
          {tab === 'overview' ? (
            <>
              <WarCourse simulationId={simulation.id} war={war} battles={detail.battles} colors={sideColors} emptyHint={battlesEmptyHint(war)}
                onOpenArchive={() => actions.setActiveTab('reports')} />
              <WarSidesTable sides={sides} leadingSide={war.leadingSide} colors={sideColors} />
              <UprisingMediationPanel mediation={detail.uprisingMediation} ownedStateIds={ownedStateIds}
                isSaving={isSaving} error={modal.name ? '' : modal.error} onPropose={actions.mediateUprising} />
            </>
          ) : null}
          {tab === 'battles' ? (
            <WarBattlesPanel
              battles={orderedActiveBattles}
              simulationId={simulation.id}
              warId={war.id}
              emptyTitle="Nema aktivnih bitaka"
              emptyHint={battlesEmptyHint(war)}
            />
          ) : null}
          {tab === 'negotiations' && negotiations ? (
            <PeaceNegotiationPanel negotiations={negotiations.negotiations} error={negotiations.error} participants={participants}
              players={multiplayer.players ?? []} busyId={negotiations.busyId} onAction={negotiations.act} onRetry={negotiations.reload}
              onCounter={(negotiation) => actions.openModal('counter', { negotiation })} />
          ) : null}
          {tab === 'reports' ? <WarReports detail={detail} completedBattles={orderedReports} activeTab={activeTab} /> : null}
        </GameTabPanels>
      </GamePanel>

      <WarDetailModals detail={detail} modal={modal} isSaving={isSaving} actions={actions} usesSeats={multiplayer.usesSeats} />
    </div>
  );
}

export default SimulationWarDetailView;
