import BattleCasualtiesTab from './BattleCasualtiesTab';
import BattleDetailHeader from './BattleDetailHeader';
import BattleOverview from './BattleOverview';
import BattleNavigation from './BattleNavigation';
import BattleRoundsTab from './BattleRoundsTab';
import BattleSidePanel from './BattleSidePanel';
import BattleWithdrawalModal from './BattleWithdrawalModal';
import SimulationSidebar from './SimulationSidebar';
import { useMultiplayer } from '../context/MultiplayerContext';
import { canActForBattleRole, ownsEngagement } from '../utils/multiplayerWarUi';

function resolveSideParticipants(war, sideKey) {
  const side = sideKey === 'A' ? war.sideA : war.sideB;
  return side.participants.filter((participant) => participant.status === 'active');
}

// Detalj bitke (REQ-SW-353, REQ-SW-360): pojacanja stizu kretanjem na mapi, ovdje ostaju povlacenje,
// ime bitke, snaga strana prema pragovima, runde i gubici.
function SimulationBattleDetailView({ detail, activeTab, withdrawalSide, actionError, isSaving, actions }) {
  const multiplayer = useMultiplayer();
  const { simulation, war, battle, attacker, defender, rounds } = detail;
  const canAct = (role) => canActForBattleRole(war, battle, role, multiplayer);
  const totalLostQuantity = attacker.losses.quantity + defender.losses.quantity;
  const tabs = [
    { key: 'overview', label: 'Pregled' },
    { key: 'forces', label: 'Jedinice', count: [...attacker.engagements, ...defender.engagements].filter((item) => item.status === 'active').length },
    { key: 'rounds', label: 'Krugovi', count: rounds.length },
    { key: 'casualties', label: 'Gubici', count: totalLostQuantity }
  ];

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulation.id} activeItem="wars" />
      <div className="simulation-main-content battle-workspace">
        <BattleDetailHeader
          simulationId={simulation.id}
          war={war}
          battle={battle}
          isBusy={isSaving}
          canConclude={canAct}
          canRename={canAct('attacker') || canAct('defender')}
          onConclude={actions.concludeBattle}
          onRename={actions.renameBattle}
        />

        {actionError ? <p role="alert" className="form-message error">{actionError}</p> : null}

        <BattleNavigation tabs={tabs} activeTab={activeTab} onSelect={actions.setActiveTab} />
        <section id={`battle-panel-${activeTab}`} role="tabpanel" tabIndex={0}
          aria-labelledby={`battle-tab-${activeTab}`} className="battle-tab-panel">
        {activeTab === 'overview' ? <BattleOverview detail={detail} actions={actions} isBusy={isSaving} canAct={canAct} /> : null}
        {activeTab === 'forces' ? (
        <section className="battle-forces-panels">
          <BattleSidePanel
            title="Napad"
            tone="attacker"
            side={attacker}
            stateName={battle.attackerStateName}
            participants={resolveSideParticipants(war, battle.attackerSide)}
            battleStatus={battle.status}
            onWithdraw={canAct('attacker') ? () => actions.openWithdrawal('attacker') : null}
            isBusy={isSaving}
          />
          <BattleSidePanel
            title="Odbrana"
            tone="defender"
            side={defender}
            stateName={battle.defenderStateName}
            participants={resolveSideParticipants(war, battle.defenderSide)}
            battleStatus={battle.status}
            onWithdraw={canAct('defender') ? () => actions.openWithdrawal('defender') : null}
            isBusy={isSaving}
          />
        </section>

        ) : null}
        {activeTab === 'rounds' || activeTab === 'casualties' ? (
        <section className="panel-card battle-detail-body">

          {activeTab === 'rounds' ? <BattleRoundsTab rounds={rounds} /> : null}
          {activeTab === 'casualties' ? (
            <BattleCasualtiesTab
              attacker={attacker}
              defender={defender}
              attackerStateName={battle.attackerStateName}
              defenderStateName={battle.defenderStateName}
              casualties={detail.casualties}
            />
          ) : null}
        </section>
        ) : null}
        </section>
      </div>

      {withdrawalSide ? (
        <BattleWithdrawalModal
          battle={battle}
          side={withdrawalSide}
          engagements={withdrawalSide === 'attacker' ? attacker.engagements : defender.engagements}
          canWithdraw={(engagement) => ownsEngagement(engagement, multiplayer)}
          isSaving={isSaving}
          errorMessage={actionError}
          onClose={actions.closeWithdrawal}
          onSubmit={actions.withdrawUnits}
        />
      ) : null}
    </div>
  );
}

export default SimulationBattleDetailView;
