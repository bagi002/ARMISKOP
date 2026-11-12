import { summarizeArmyContracts } from '../../utils/armyProcurementUi';
import { formatInteger, formatMoney, timelineFromSimulation } from '../../utils/procurementUi';

// Kratak pregled nabavki vojske; detalji su u pod-kartici Nabavke (REQ-SW-271).
function ArmyProcurementSummaryCard({ simulation, armyContracts, onOpen }) {
  const currentTurn = Number(timelineFromSimulation(simulation)?.turn ?? 0);
  const summary = summarizeArmyContracts(armyContracts.contracts, currentTurn);
  return (
    <section className="panel-card army-card">
      <header className="army-card-head">
        <h2>Nabavke</h2>
        <div className="army-card-head-action"><button type="button" className="button ghost" onClick={onOpen}>Nabavke →</button></div>
      </header>
      {armyContracts.isLoading ? <p className="muted-text">Ucitavanje...</p> : (
        <dl className="army-facts">
          <div><dt>Aktivni ugovori</dt><dd>{summary.openCount}</dd></div>
          <div><dt>Na putu</dt><dd>{formatInteger(summary.remainingUnits)} kom</dd></div>
          <div><dt>Preostale rate</dt><dd>{formatMoney(summary.remainingPayments)}</dd></div>
          <div><dt>Dospelo neplaceno</dt><dd className={summary.overdue > 0 ? 'negative' : ''}>{formatMoney(summary.overdue)}</dd></div>
        </dl>
      )}
    </section>
  );
}

export default ArmyProcurementSummaryCard;
