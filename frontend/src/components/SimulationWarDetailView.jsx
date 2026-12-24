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

// Detalj rata u varijanti Štab (REQ-SW-590, REQ-SW-609, REQ-SW-958): sažeto zaglavlje sa putanjom i činjenicama,
// zatim tabovi Pregled / Bitke / Pregovori / Mirovni sporazumi / Hronologija u jednom glavnom panelu.
// ?tab=negotiations sa Središta i ?peace=1 iz ratne sobe bitke obrađuje SimulationWarDetailPage.
function SimulationWarDetailView({ detail, activeTab, modal, isSaving, actions, negotiations, desk = false }) {
  const { simulation, war, sides, activeBattles, completedBattles, peaceAgreements, timeline } = detail;
  const groupId = useId();
  const multiplayer = useMultiplayer();
  const sideColors = { A: resolveWarSideColor(sides.A.participants, 'A'), B: resolveWarSideColor(sides.B.participants, 'B') };
  const participants = [...sides.A.participants, ...sides.B.participants];
  const ownedStateIds = new Set((multiplayer.ownedStates ?? []).map((state) => Number(state.id)));
  const awaitingMe = (negotiations?.negotiations ?? []).filter((entry) => entry.status === 'open' && entry.actions?.awaitingMe).length;
  const orderedActiveBattles = orderWarBattles(activeBattles, [], multiplayer.usesSeats ? ownedStateIds : null);
  const orderedReports = orderWarBattles([], completedBattles, multiplayer.usesSeats ? ownedStateIds : null);
  const usesArchive = desk || activeTab === 'reports';
  const reportTabs = usesArchive ? [{ key: 'reports', label: 'Arhiva', count: completedBattles.length + peaceAgreements.length }]
    : [{ key: 'peace', label: 'Mirovni sporazumi', count: peaceAgreements.length }, { key: 'timeline', label: 'Hronologija', count: timeline.length }];
  const tab = usesArchive && ['peace', 'timeline'].includes(activeTab) ? 'reports' : activeTab;
  const tabs = [
    { key: 'overview', label: 'Pregled' },
    { key: 'battles', label: usesArchive ? 'Bitke u toku' : 'Bitke', count: activeBattles.length + (usesArchive ? 0 : completedBattles.length) },
    ...(multiplayer.usesSeats ? [{ key: 'negotiations', label: 'Pregovori', count: negotiations?.openCount ?? 0, alert: awaitingMe ? 'čeka tvoj odgovor' : '' }] : []),
    ...reportTabs
  ];

  const navigation = <WarDetailTabs inBar={desk} tabs={tabs} groupId={groupId} activeTab={tab} onSelect={actions.setActiveTab} />;

  return (
    <div className={desk ? 'war-command-page ks-war-command' : 'war-command-page'}>
      <WarDetailHeader desk={desk} simulationId={simulation.id} war={war} sides={sides} activeBattles={activeBattles}
        completedBattles={completedBattles} onOpenModal={actions.openModal} tabs={desk ? navigation : null} />

      {desk ? null : navigation}

      <GamePanel main className="war-command-panel">
        <GameTabPanels tabs={tabs} groupId={groupId} activeKey={tab} className="war-command-tabpanel">
          {tab === 'overview' ? (
            <>
              {desk ? (
                <>
                  <WarCourse simulationId={simulation.id} war={war} battles={detail.battles} colors={sideColors} emptyHint={battlesEmptyHint(war)}
                    onOpenArchive={() => actions.setActiveTab('reports')} />
                  <WarSidesTable sides={sides} leadingSide={war.leadingSide} colors={sideColors} />
                </>
              ) : <WarSidesPanel sides={sides} leadingSide={war.leadingSide} />}
              <UprisingMediationPanel mediation={detail.uprisingMediation} ownedStateIds={ownedStateIds}
                isSaving={isSaving} error={modal.name ? '' : modal.error} onPropose={actions.mediateUprising} />
            </>
          ) : null}
          {tab === 'battles' ? (
            <WarBattlesPanel
              battles={usesArchive ? orderedActiveBattles : [...orderedActiveBattles, ...orderedReports]}
              simulationId={simulation.id}
              warId={war.id}
              emptyTitle={usesArchive ? 'Nema aktivnih bitaka' : 'Nema bitaka'}
              emptyHint={battlesEmptyHint(war)}
            />
          ) : null}
          {tab === 'negotiations' && negotiations ? (
            <PeaceNegotiationPanel desk={desk} negotiations={negotiations.negotiations} error={negotiations.error} participants={participants}
              players={multiplayer.players ?? []} busyId={negotiations.busyId} onAction={negotiations.act} onRetry={negotiations.reload}
              onCounter={(negotiation) => actions.openModal('counter', { negotiation })} />
          ) : null}
          {tab === 'reports' ? <WarReports detail={detail} completedBattles={orderedReports} activeTab={activeTab} /> : null}
          {tab === 'peace' ? <WarPeacePanel simulationId={simulation.id} peaceAgreements={peaceAgreements} secessionOutcome={war.independenceCrisis?.warOutcome} /> : null}
          {tab === 'timeline' ? <WarTimelinePanel timeline={timeline} /> : null}
        </GameTabPanels>
      </GamePanel>

      <WarDetailModals detail={detail} modal={modal} isSaving={isSaving} actions={actions} usesSeats={multiplayer.usesSeats} />
    </div>
  );
}

export default SimulationWarDetailView;
