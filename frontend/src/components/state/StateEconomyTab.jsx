import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { fetchStateFinances } from '../../api/simulationStateFinanceApi';
import { ECONOMY_VIEWS, resolveEconomyView } from '../../utils/stateEconomyViewUi';
import StateArmyUpkeepCard from './StateArmyUpkeepCard';
import StateBudgetPotsCard from './StateBudgetPotsCard';
import StateBudgetPotsStrip from './StateBudgetPotsStrip';
import StateBudgetStrip from './StateBudgetStrip';
import StateEconomyOverview from './StateEconomyOverview';
import StateLedgerView from './StateLedgerView';
import StateLoansCard from './StateLoansCard';
import StateUnPaymentsCard from './StateUnPaymentsCard';

function renderView(view, record, openView, budgetProps) {
  if (view === 'budgets') return <StateBudgetPotsCard {...budgetProps} budgets={record.budgets} />;
  if (view === 'income' || view === 'expense') return <StateLedgerView key={view} record={record} kind={view} />;
  if (view === 'loans') return <StateLoansCard {...budgetProps} debts={record.debts} />;
  if (view === 'upkeep') return <StateArmyUpkeepCard upkeep={record.armyUpkeep} />;
  if (view === 'un') return <StateUnPaymentsCard un={record.un} lastTurn={record.expenses.last} />;
  return <StateEconomyOverview record={record} onOpenView={openView} />;
}

// Kartica "Ekonomija" (REQ-SW-263..265, REQ-SW-269): traka budzeta i sledeceg obracuna, pa jedna tema po
// pod-kartici (pregled, budzeti, prihodi, rashodi, krediti, odrzavanje vojske, UN; izbor u URL-u ?view=).
function StateEconomyTab({ simulationId, stateId, refreshKey }) {
  const [record, setRecord] = useState(null);
  const [error, setError] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const view = resolveEconomyView(searchParams.get('view'));

  const openView = (key) => {
    const next = new URLSearchParams(searchParams);
    if (key === 'overview') next.delete('view'); else next.set('view', key);
    setSearchParams(next, { replace: true });
  };

  const load = useCallback(async () => {
    try {
      setRecord(await fetchStateFinances(simulationId, stateId));
      setError('');
    } catch (loadError) {
      setError(loadError.message);
    }
  }, [simulationId, stateId]);

  useEffect(() => {
    load();
  }, [load, refreshKey]);

  if (!record) {
    return <section className="panel-card">{error ? <p className="form-message error">{error}</p> : <p className="muted-text">Ucitavanje ekonomije...</p>}</section>;
  }

  return (
    <div className="state-economy-tab">
      {error ? <p className="form-message error">{error}</p> : null}
      <StateBudgetStrip record={record} />
      {view === 'budgets' ? null : <StateBudgetPotsStrip budgets={record.budgets} onOpen={() => openView('budgets')} />}
      <nav className="state-economy-nav" aria-label="Teme ekonomije">
        {ECONOMY_VIEWS.map((option) => (
          <button key={option.key} type="button" className={view === option.key ? 'active' : ''} aria-current={view === option.key ? 'page' : undefined} onClick={() => openView(option.key)}>
            {option.label}
          </button>
        ))}
      </nav>
      {renderView(view, record, openView, { simulationId, stateId, onChanged: load })}
    </div>
  );
}

export default StateEconomyTab;
