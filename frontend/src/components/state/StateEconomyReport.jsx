import ConfederationContributionsCard from './ConfederationContributionsCard';
import ConfederationBudgetRecommendationCard from './ConfederationBudgetRecommendationCard';
import ConfederationBudgetRequestsCard from './ConfederationBudgetRequestsCard';
import ConfederationRulesCard from './ConfederationRulesCard';
import DemandRulesCard from './DemandRulesCard';
import StateBudgetPotsCard from './StateBudgetPotsCard';
import StateLoansCard from './StateLoansCard';
import StateMoneyFlowView from './economy/StateMoneyFlowView';
import StateObligationsView from './economy/StateObligationsView';

function StateEconomyReport({ view, record, ...props }) {
  const { simulationId, stateId, onChanged, hideLastTurn, ledger } = props;
  if (view === 'budgets') {
    return (
      <>
        {record.state?.isConfederation ? null : <ConfederationBudgetRecommendationCard simulationId={simulationId} stateId={stateId} />}
        <StateBudgetPotsCard simulationId={simulationId} stateId={stateId} budgets={record.budgets} onChanged={onChanged} />
      </>
    );
  }
  if (view === 'debts') return <StateLoansCard simulationId={simulationId} stateId={stateId} debts={record.debts} onChanged={onChanged} />;
  if (view === 'obligations') return <StateObligationsView record={record} />;
  if (view === 'confederation') {
    return (
      <ConfederationContributionsCard simulationId={simulationId} stateId={stateId} members={record.confederationMembers ?? []}
        contributionsTotal={record.confederationContributionsTotal ?? 0} onChanged={onChanged}
        rulesCard={(
          <>
            <DemandRulesCard simulationId={simulationId} stateId={stateId} />
            <ConfederationRulesCard simulationId={simulationId} stateId={stateId} />
            <ConfederationBudgetRequestsCard simulationId={simulationId} stateId={stateId} />
          </>
        )} />
    );
  }
  return <StateMoneyFlowView record={record} hideLastTurn={hideLastTurn} {...ledger} />;
}

export default StateEconomyReport;
