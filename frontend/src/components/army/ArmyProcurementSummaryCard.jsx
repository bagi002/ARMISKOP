import { summarizeArmyContracts } from '../../utils/armyProcurementUi';
import { formatInteger, formatMoney, timelineFromSimulation } from '../../utils/procurementUi';
import { GameButton, GamePanel, LoadingState } from '../ui';

// Kratak pregled nabavki vojske; detalji su u pod-kartici Nabavke (REQ-SW-271, REQ-SW-626).
function ArmyProcurementSummaryCard({ simulation, armyContracts, onOpen }) {
  const currentTurn = Number(timelineFromSimulation(simulation)?.turn ?? 0);
  const summary = summarizeArmyContracts(armyContracts.contracts, currentTurn);
  return (
    <GamePanel chamfered={false} className="army-card">
      <header className="army-card-head">
        <h2>Nabavke</h2>
        <div className="army-card-head-action"><GameButton variant="ghost" onClick={onOpen}>Nabavke →</GameButton></div>
      </header>
      {armyContracts.isLoading ? <LoadingState message="Ucitavanje..." /> : (
        <dl className="army-facts">
          <div><dt>Aktivni ugovori</dt><dd>{summary.openCount}</dd></div>
          <div><dt>Na putu</dt><dd>{formatInteger(summary.remainingUnits)} kom</dd></div>
          <div><dt>Preostale rate</dt><dd>{formatMoney(summary.remainingPayments)}</dd></div>
          <div><dt>Dospelo neplaceno</dt><dd className={summary.overdue > 0 ? 'negative' : ''}>{formatMoney(summary.overdue)}</dd></div>
        </dl>
      )}
    </GamePanel>
  );
}

export default ArmyProcurementSummaryCard;
