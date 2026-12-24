import { useId, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { carryMapReturn, resolveWarMapLink } from '../utils/warScreenUi';
import { useMultiplayer } from '../context/MultiplayerContext';
import { buildBattleDecisions, buildBattleTiles, buildContactSides, buildFrontScale, buildRoundTimeline, buildStrengthDuel, resolveBattleColors } from '../utils/battleRoomUi';
import { canActForBattleRole, ownsEngagement } from '../utils/multiplayerWarUi';
import BattleDecisionsPanel from './battle/BattleDecisionsPanel';
import BattleForcePanel from './battle/BattleForcePanel';
import BattleFrontBand from './battle/BattleFrontBand';
import BattleLossesPanel from './battle/BattleLossesPanel';
import BattleRoomHeader from './battle/BattleRoomHeader';
import BattleRoundTimeline from './battle/BattleRoundTimeline';
import BattleWithdrawalModal from './BattleWithdrawalModal';
import BattleSurroundingsMap from './map/BattleSurroundingsMap';
import { GameTabPanels, GameTabs } from './ui';

function participantNames(war, sideKey) {
  const side = sideKey === 'A' ? war.sideA : war.sideB;
  return side.participants.filter((participant) => participant.status === 'active').map((participant) => participant.stateName);
}

function frontFootnote(battle) {
  if (battle.isContact) return null;
  return battle.status === 'completed'
    ? `Konačno poravnanje: ${battle.territoryTransfer} km² je trajno preneseno (${battle.outcomeLabel}).`
    : 'Kontrola je privremena i prenosi se na države tek kada se bitka završi.';
}

// Detalj bitke kao ratna soba u varijanti Štab (REQ-SW-627, REQ-SW-958: sažeto zaglavlje sa putanjom i povratkom na mapu; ranije REQ-SW-353, REQ-SW-360, REQ-SW-590): zaglavlje sa stranama u bojama
// drzava, front i odnos snaga u jednoj traci, panel odluka, runde kao vremenska linija, gubici i mala mapa okoline;
// tab Jedinice nosi naoruzanje i angazovane jedinice obje strane.
function SimulationBattleDetailView({ detail, activeTab, withdrawalSide, actionError, isSaving, actions, desk = false }) {
  const groupId = useId();
  const [searchParams] = useSearchParams();
  const multiplayer = useMultiplayer();
  const { simulation, war, battle, attacker, defender, rounds, casualties, contact } = detail;
  const canAct = (role) => !multiplayer.isLoading && canActForBattleRole(war, battle, role, multiplayer);
  const colors = useMemo(() => resolveBattleColors(war, battle), [war, battle]);
  const isActive = battle.status === 'active';
  const engagedGroupIds = [...attacker.engagements, ...defender.engagements].filter((entry) => entry.status === 'active' && entry.groupId !== null).map((entry) => entry.groupId);
  const tab = activeTab === 'forces' ? 'forces' : 'overview';
  const tabs = [
    { key: 'overview', label: desk && !isActive ? 'Izvještaj' : 'Ratna soba', badge: null, alert: null },
    { key: 'forces', label: 'Jedinice', badge: engagedGroupIds.length || null, alert: null }
  ];

  const decisions = buildBattleDecisions({ detail, canAct });
  if (decisions.peace) {
    decisions.peace.to = carryMapReturn(`${decisions.peace.to}&battle=${battle.id}`, searchParams);
  }
  const mapLink = resolveWarMapLink(searchParams, simulation.id);
  if (mapLink.label === 'Nazad na mapu') {
    for (const { decisions: items } of decisions.roles) {
      const reinforce = items.find(({ key }) => key === 'reinforce');
      if (reinforce) reinforce.to = mapLink.to;
    }
  }

  const navigation = <GameTabs tabs={tabs} groupId={groupId} activeKey={tab} onChange={actions.setActiveTab} label="Prikaz bitke" />;

  return (
    <div className={desk ? 'war-command-page br-page ks-war-command ks-battle-work' : 'war-command-page br-page'}>
      <BattleRoomHeader desk={desk} simulation={simulation} war={war} battle={battle} colors={colors} tiles={buildBattleTiles(battle, rounds)}
        canRename={canAct('attacker') || canAct('defender')} isBusy={isSaving} onRename={actions.renameBattle} tabs={desk ? navigation : null} />
      {actionError ? <p role="alert" className="so-note is-error">{actionError}</p> : null}
      {desk ? null : navigation}

      <GameTabPanels tabs={tabs} groupId={groupId} activeKey={tab} className={desk ? 'ks-battle-content' : undefined}>
        {tab === 'overview' ? (
          <div className="br-grid">
            <BattleFrontBand scale={contact ? null : buildFrontScale(battle)} contactSides={buildContactSides(contact)}
              duel={buildStrengthDuel(detail.strengthComparison)} colors={colors} footnote={frontFootnote(battle)} />
            <BattleDecisionsPanel decisions={decisions} battle={battle} isBusy={isSaving}
              onWithdraw={actions.openWithdrawal} onConclude={actions.concludeBattle} />
            <BattleRoundTimeline entries={buildRoundTimeline(rounds, casualties, { isContact: battle.isContact })} />
            <BattleLossesPanel attacker={attacker} defender={defender} battle={battle} casualties={casualties} />
            {contact?.centerCell !== null && contact?.centerCell !== undefined ? (
              <BattleSurroundingsMap simulationId={simulation.id} battleId={battle.id} centerCell={contact.centerCell} radiusKm={contact.radiusKm} engagedGroupIds={engagedGroupIds} />
            ) : null}
          </div>
        ) : (
          <div className="br-forces">
            <BattleForcePanel role="attacker" side={attacker} stateName={battle.attackerStateName} participants={participantNames(war, battle.attackerSide)}
              color={colors.attacker} isActive={isActive} onWithdraw={canAct('attacker') ? () => actions.openWithdrawal('attacker') : null} isBusy={isSaving} />
            <BattleForcePanel role="defender" side={defender} stateName={battle.defenderStateName} participants={participantNames(war, battle.defenderSide)}
              color={colors.defender} isActive={isActive} onWithdraw={canAct('defender') ? () => actions.openWithdrawal('defender') : null} isBusy={isSaving} />
          </div>
        )}
      </GameTabPanels>

      {withdrawalSide ? (
        <BattleWithdrawalModal battle={battle} side={withdrawalSide}
          engagements={withdrawalSide === 'attacker' ? attacker.engagements : defender.engagements}
          canWithdraw={(engagement) => ownsEngagement(engagement, multiplayer)} isSaving={isSaving} errorMessage={actionError}
          onClose={actions.closeWithdrawal} onSubmit={actions.withdrawUnits} />
      ) : null}
    </div>
  );
}

export default SimulationBattleDetailView;
