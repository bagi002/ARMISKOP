import BattleCasualtiesTab from './BattleCasualtiesTab';
import BattleDetailHeader from './BattleDetailHeader';
import BattleOverview from './BattleOverview';
import BattleNavigation from './BattleNavigation';
import BattleReinforcementModal from './BattleReinforcementModal';
import BattleRoundsTab from './BattleRoundsTab';
import BattleSidePanel from './BattleSidePanel';
import BattleWithdrawalModal from './BattleWithdrawalModal';
import SimulationSidebar from './SimulationSidebar';
import { resolveSideForcesForParticipant, resolveUnForcesAvailableForBattleSide } from '../utils/battleParticipantUi';

function resolveSideParticipants(war, sideKey) {
  const side = sideKey === 'A' ? war.sideA : war.sideB;
  return side.participants.filter((participant) => participant.status === 'active');
}

function SimulationBattleDetailView({
  detail,
  warForces,
  activeTab,
  reinforcementSide,
  withdrawalSide,
  actionError,
  isSaving,
  actions
}) {
  const { simulation, war, battle, attacker, defender, rounds } = detail;
  const totalLostQuantity = attacker.losses.quantity + defender.losses.quantity;
  const tabs = [
    { key: 'overview', label: 'Pregled' },
    { key: 'forces', label: 'Jedinice', count: [...attacker.engagements, ...defender.engagements].filter((item) => item.status === 'active').length },
    { key: 'rounds', label: 'Krugovi', count: rounds.length },
    { key: 'casualties', label: 'Gubici', count: totalLostQuantity }
  ];

  const sides = { A: war.sideA, B: war.sideB };
  const reinforcementForces = reinforcementSide
    ? resolveSideForcesForParticipant(
        sides,
        warForces,
        reinforcementSide === 'attacker' ? battle.attackerParticipantId : battle.defenderParticipantId,
        { includeUnForces: resolveUnForcesAvailableForBattleSide(battle, reinforcementSide) }
      )
    : [];

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulation.id} activeItem="wars" />
      <div className="simulation-main-content battle-workspace">
        <BattleDetailHeader
          simulationId={simulation.id}
          war={war}
          battle={battle}
          isBusy={isSaving}
          onConclude={actions.concludeBattle}
        />

        {actionError ? <p role="alert" className="form-message error">{actionError}</p> : null}

        <BattleNavigation tabs={tabs} activeTab={activeTab} onSelect={actions.setActiveTab} />
        <section id={`battle-panel-${activeTab}`} role="tabpanel" tabIndex={0}
          aria-labelledby={`battle-tab-${activeTab}`} className="battle-tab-panel">
        {activeTab === 'overview' ? <BattleOverview detail={detail} actions={actions} isBusy={isSaving} /> : null}
        {activeTab === 'forces' ? (
        <section className="battle-forces-panels">
          <BattleSidePanel
            title="Napad"
            tone="attacker"
            side={attacker}
            stateName={battle.attackerStateName}
            participants={resolveSideParticipants(war, battle.attackerSide)}
            battleStatus={battle.status}
            onReinforce={() => actions.openReinforcement('attacker')}
            onWithdraw={() => actions.openWithdrawal('attacker')}
            isBusy={isSaving}
          />
          <BattleSidePanel
            title="Odbrana"
            tone="defender"
            side={defender}
            stateName={battle.defenderStateName}
            participants={resolveSideParticipants(war, battle.defenderSide)}
            battleStatus={battle.status}
            onReinforce={() => actions.openReinforcement('defender')}
            onWithdraw={() => actions.openWithdrawal('defender')}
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

      {reinforcementSide ? (
        <BattleReinforcementModal
          battle={battle}
          side={reinforcementSide}
          forces={reinforcementForces}
          isSaving={isSaving}
          errorMessage={actionError}
          onClose={actions.closeReinforcement}
          onSubmit={actions.sendReinforcements}
        />
      ) : null}

      {withdrawalSide ? (
        <BattleWithdrawalModal
          battle={battle}
          side={withdrawalSide}
          engagements={withdrawalSide === 'attacker' ? attacker.engagements : defender.engagements}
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
