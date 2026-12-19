import { useId, useMemo } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { economyViewSearch, resolveEconomyView, resolveEconomyViews, resolveLedgerKind } from '../../utils/stateEconomyViewUi';
import { buildEconomyKpis, resolveShortage } from '../../utils/stateMoneyFlowUi';
import { ErrorState, GameButton, GameTabPanels, GameTabs, LoadingState } from '../ui';
import ConfederationContributionsCard from './ConfederationContributionsCard';
import ConfederationBudgetRecommendationCard from './ConfederationBudgetRecommendationCard';
import ConfederationBudgetRequestsCard from './ConfederationBudgetRequestsCard';
import ConfederationRulesCard from './ConfederationRulesCard';
import StateBudgetPotsCard from './StateBudgetPotsCard';
import StateTaskOverview from './StateTaskOverview';
import StateLoansCard from './StateLoansCard';
import StateLastTurnSpendCard from './economy/StateLastTurnSpendCard';
import StateMoneyFlowView from './economy/StateMoneyFlowView';
import StateObligationsView from './economy/StateObligationsView';

function renderView(view, record, props) {
  const { simulationId, stateId, onChanged, ledgerKind, hideLastTurn } = props;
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
            <ConfederationRulesCard simulationId={simulationId} stateId={stateId} />
            <ConfederationBudgetRequestsCard simulationId={simulationId} stateId={stateId} />
          </>
        )} />
    );
  }
  return <StateMoneyFlowView key={ledgerKind} record={record} initialLedgerKind={ledgerKind} hideLastTurn={hideLastTurn} />;
}

// Sekcija "Ekonomija" (REQ-SW-623; ranije REQ-SW-263..265, 269, 533): pokazatelji obracuna, upozorenje o manjku
// sa akcijama i cetiri teme (Tok novca, Budzeti, Dugovi i krediti, Obaveze; za konfederaciju i Konfederacija).
// Clanica KF (REQ-SW-651): samo Tok novca i Budzeti, sve read-only. Republika u Budzetima vidi preporuku KF (REQ-SW-880).
// Finansije ucitava stranica drzave (REQ-SW-621, useStateFinances).
function StateEconomyTab({ simulationId, stateId, finances }) {
  const { record, error, reload } = finances;
  const groupId = useId();
  const [searchParams, setSearchParams] = useSearchParams();
  const multiplayer = useMultiplayer();
  const isConfederation = Boolean(record?.state?.isConfederation);
  const memberReadOnly = Boolean(
    multiplayer.usesSeats
    && !multiplayer.ownsState?.(Number(stateId))
    && multiplayer.isMemberOfConfederation?.(Number(stateId))
  );
  const viewOptions = useMemo(
    () => ({ memberReadOnly }),
    [memberReadOnly]
  );
  const views = useMemo(() => resolveEconomyViews(isConfederation, viewOptions), [isConfederation, viewOptions]);
  const view = resolveEconomyView(searchParams.get('view'), isConfederation, viewOptions);
  const ledgerKind = resolveLedgerKind(searchParams.get('ledger'), searchParams.get('view'));

  const openView = (key, ledger) => setSearchParams(
    (current) => economyViewSearch(current, key, ledger), { replace: true }
  );

  if (!record) {
    return error
      ? <ErrorState message={error} action={<GameButton onClick={reload}>Pokusaj ponovo</GameButton>} />
      : <LoadingState message="Ucitavanje ekonomije..." />;
  }
  const shortage = resolveShortage(record);
  const openBudgets = () => openView('budgets');
  const openDebts = () => openView('debts');
  const actions = {
    inflow: { label: 'Knjiga prihoda', open: () => openView('flow', 'income') },
    outflow: { label: 'Knjiga rashoda', open: () => openView('flow', 'expense') },
    balance: { label: 'Raspodjela budžeta', open: openBudgets },
    debt: memberReadOnly ? null : { label: 'Dugovi i krediti', open: openDebts }
  };

  return (
    <div className="se-tab">
      {error ? <ErrorState title="Ekonomija nije osvježena" message={error}
        action={<GameButton size="small" onClick={reload}>Pokušaj ponovo</GameButton>} /> : null}
      <StateTaskOverview title="Naredni obračun" metrics={buildEconomyKpis(record)} actions={actions} />
      {shortage ? (
        <div className="se-shortage" role="alert">
          <span className="se-shortage-mark" aria-hidden="true">!</span>
          <div><strong>Budzet ne pokriva sljedeci obracun.</strong> <span>{shortage.text} Rate ce kasniti ili ce budzet otici u minus.</span></div>
          <GameButton size="small" onClick={openBudgets}>Raspodjela budžeta</GameButton>
          {memberReadOnly ? null : <GameButton size="small" onClick={openDebts}>Dugovi i krediti</GameButton>}
        </div>
      ) : null}
      {isConfederation ? (
        <StateLastTurnSpendCard expenses={record.expenses} isConfederation />
      ) : null}
      <div className="se-nav">
        <GameTabs tabs={views} groupId={groupId}
          activeKey={view} onChange={openView} label="Teme ekonomije" />
      </div>
      <GameTabPanels tabs={views} groupId={groupId} activeKey={view}>
        {renderView(view, record, {
          simulationId,
          stateId,
          onChanged: reload,
          ledgerKind,
          hideLastTurn: isConfederation
        })}
      </GameTabPanels>
    </div>
  );
}

export default StateEconomyTab;
