import { describeLastReport } from '../../../utils/mandateUi';
import { expectedInflow } from '../../../utils/stateBudgetPotsUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { ErrorState, GameButton, LoadingState } from '../../ui';
import MandatePlanList from '../mandate/MandatePlanList';
import PendingDecisionsBar from '../PendingDecisionsBar';

function DefenseOverview({ government, mandate, overview, simulationId, stateId, canEdit, onReport, onMandate }) {
  const { latest, latestDecision, decisions } = overview;
  const decisionTurn = latestDecision?.resolvedTurn ?? latestDecision?.createdTurn;
  const showDecision = latestDecision && (!latest || decisionTurn >= latest.lastReport.turnNumber);
  return (
    <div className="ks-defense-overview">
      <section className="ks-plate ks-scroll ks-defense-work" aria-label="Otvorene odluke Ministarstva odbrane">
        {government.record && decisions.length ? null : <h4>Otvorene odluke</h4>}
        {government.record ? (
          decisions.length > 0
            ? <PendingDecisionsBar simulationId={simulationId} stateId={stateId}
              record={{ ...government.record, pendingDecisions: decisions }} canEdit={canEdit} onAnswered={government.reload} />
            : <p>Odbrana nema odluka na čekanju.</p>
        ) : government.error
          ? <ErrorState title="Odluke nisu dostupne" message={government.error} onRetry={government.reload} />
          : <LoadingState message="Učitavanje odluka…" />}
      </section>
      <section className="ks-plate ks-scroll ks-defense-work">
        <h4>Posljednja izvršena odluka</h4>
        {showDecision ? (
          <>
            <p><strong>{latestDecision.summary ?? latestDecision.kind}</strong> · potez {decisionTurn}</p>
            {latestDecision.resultNote ? <p>{latestDecision.resultNote}</p> : null}
            <GameButton size="small" variant="primary" onClick={() => onReport(latestDecision.optionKey)}>Otvori izvještaj</GameButton>
          </>
        ) : latest ? (
          <>
            <p><strong>{latest.label}</strong> · {describeLastReport(latest.lastReport)}</p>
            <MandatePlanList actions={latest.lastReport.actions.slice(0, 1)} emptyText="Nema zabilježenih radnji." />
            <GameButton size="small" variant="primary" onClick={() => onReport(latest.key)}>Otvori izvještaj</GameButton>
          </>
        ) : (
          <>
            <p>{mandate.record ? 'Nema zabilježene izvršene radnje.' : 'Podaci za izvještaj nisu dostupni.'}</p>
            <GameButton size="small" onClick={() => onReport()}>Otvori izvještaj</GameButton>
          </>
        )}
        <GameButton size="small" variant="ghost" onClick={onMandate}>Otvori mandat</GameButton>
      </section>
    </div>
  );
}

function DefenseSpending({ finances, simulationId, stateId, onReport }) {
  const record = finances.record;
  const pot = record?.budgets?.categories?.find(({ key }) => key === 'military');
  const income = Number.isFinite(record?.budgets?.expectedIncome) && pot
    ? expectedInflow(record.budgets.expectedIncome, pot.share) : null;
  const expenses = record?.expenses?.last;
  const military = expenses?.groups?.find(({ key }) => key === 'military');
  return (
    <div className="ks-defense-overview">
      <section className="ks-plate ks-scroll ks-defense-work">
        <h4>Kasa Vojska</h4>
        <dl className="ks-defense-spending">
          <div><dt>Stanje kase</dt><dd>{formatSettlementAmount(pot?.balance)}</dd></div>
          <div><dt>Očekivani priliv</dt><dd>{formatSettlementAmount(income)}</dd></div>
          <div><dt>Obaveze sljedećeg obračuna</dt><dd>{formatSettlementAmount(pot?.mandatory)}</dd></div>
        </dl>
        {finances.error ? <ErrorState compact message={finances.error} onRetry={finances.reload} /> : null}
        <GameButton size="small" to={`/simulations/${simulationId}/states/${stateId}?tab=armies`}>Budžeti vojski</GameButton>
        <GameButton size="small" to={`/simulations/${simulationId}/states/${stateId}?tab=economy&view=budgets`}>Raspodjela</GameButton>
      </section>
      <section className="ks-plate ks-scroll ks-defense-work">
        <h4>Vojni rashodi</h4>
        <p>{expenses?.hasData ? `Potvrđeni iznos · potez ${expenses.turnNumber}` : 'Nema potvrđenog iznosa.'}</p>
        {expenses?.hasData ? <strong>{formatSettlementAmount(military?.amount ?? 0)}</strong> : null}
        <div className="ks-defense-links">
          <GameButton size="small" onClick={() => onReport()}>Izvještaj resora</GameButton>
          <GameButton size="small" to={`/simulations/${simulationId}/states/${stateId}?tab=economy&view=ledger&ledger=expense&period=last`}>Knjiga rashoda</GameButton>
        </div>
      </section>
    </div>
  );
}

export { DefenseOverview, DefenseSpending };
