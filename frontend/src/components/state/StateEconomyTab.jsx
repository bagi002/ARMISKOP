import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { economyViewSearch, resolveEconomyView, resolveEconomyViews, resolveLedgerKind } from '../../utils/stateEconomyViewUi';
import { buildEconomyKpis, resolveShortage } from '../../utils/stateMoneyFlowUi';
import { gameTabIds } from '../../utils/uiKit';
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
import StateSettlementDesk from './economy/StateSettlementDesk';
import { StateConfirmedSettlement } from './economy/StateSettlementSheet';

function renderView(view, record, props) {
  const { simulationId, stateId, onChanged, hideLastTurn, ledger, desk } = props;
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
  return (
    <>
      {desk ? <StateConfirmedSettlement record={record} showExpenseDetails /> : null}
      <StateMoneyFlowView record={record} hideLastTurn={hideLastTurn} ledgerOnly={desk} {...ledger} />
    </>
  );
}

// Sekcija "Ekonomija" (REQ-SW-623; ranije REQ-SW-263..265, 269, 533): pokazatelji obracuna, upozorenje o manjku
// sa akcijama i cetiri teme (Tok novca, Budzeti, Dugovi i krediti, Obaveze; za konfederaciju i Konfederacija).
// Clanica KF (REQ-SW-651): samo Tok novca i Budzeti, sve read-only. Republika u Budzetima vidi preporuku KF (REQ-SW-880).
// Vrstu knjige odredjuje samo URL (?ledger=); precica uz to trazi da se knjiga pokaze i dobije fokus (REQ-SW-1193).
// Finansije ucitava stranica drzave (REQ-SW-621, useStateFinances).
function StateEconomyTab({ simulationId, stateId, finances, state, simulation, desk = false }) {
  const { record, error, reload } = finances;
  const groupId = useId();
  const [searchParams, setSearchParams] = useSearchParams();
  const multiplayer = useMultiplayer();
  const isConfederation = Boolean(record?.state?.isConfederation ?? state?.isConfederation);
  const memberReadOnly = Boolean(
    multiplayer.usesSeats
    && !multiplayer.ownsState?.(Number(stateId))
    && multiplayer.isMemberOfConfederation?.(Number(stateId))
  );
  const viewOptions = useMemo(
    () => ({ memberReadOnly, desk }),
    [memberReadOnly, desk]
  );
  const views = useMemo(() => resolveEconomyViews(isConfederation, viewOptions), [isConfederation, viewOptions]);
  const ledgerParam = searchParams.get('ledger');
  const view = resolveEconomyView(searchParams.get('view'), isConfederation, { ...viewOptions, ledgerParam });
  const ledgerKind = resolveLedgerKind(ledgerParam, searchParams.get('view'));
  const ledgerView = desk ? 'ledger' : 'flow';

  const openView = (key, ledger) => setSearchParams(
    (current) => economyViewSearch(current, key, ledger), { replace: true }
  );
  // Zahtjev traje dok ga knjiga ne ispuni, pa radi i kad je adresa vec ista i kad je otvorena druga tema.
  const [destination, setDestination] = useState(null);
  useEffect(() => {
    if (destination !== view) return;
    document.getElementById(gameTabIds(groupId, view).tabId)?.focus();
    setDestination(null);
  }, [destination, groupId, view]);
  const openDeskView = (key) => {
    setDestination(key);
    openView(key);
  };

  const [isLedgerRequested, setLedgerRequested] = useState(false);
  const clearLedgerRequest = useCallback(() => setLedgerRequested(false), []);
  const openLedger = (kind) => {
    setLedgerRequested(true);
    openView(ledgerView, kind);
  };

  const pending = error
    ? <ErrorState message={error} onRetry={reload} isRetrying={finances.isLoading} />
    : <LoadingState message="Učitavanje ekonomije…" />;
  const navigation = <GameTabs tabs={views} groupId={groupId} activeKey={view} onChange={openView} label="Teme ekonomije" />;
  const viewProps = {
    simulationId,
    stateId,
    onChanged: reload,
    desk,
    hideLastTurn: desk || isConfederation,
    ledger: {
      ledgerKind,
      onLedgerKindChange: (kind) => openView(ledgerView, kind),
      onOpenLedger: openLedger,
      isLedgerRequested,
      onLedgerShown: clearLedgerRequest
    }
  };

  if (desk) {
    const isSettlement = view === 'flow';
    return (
      <div className="ks-economy">
        <div className="ks-economy-nav">{navigation}</div>
        <GameTabPanels tabs={views} groupId={groupId} activeKey={view} className={isSettlement ? 'ks-economy-active' : 'ks-economy-report ks-plate ks-scroll'}>
          {isSettlement
            ? <StateSettlementDesk finances={finances} state={state} simulation={simulation} views={views} onOpenView={openDeskView} onOpenLedger={openLedger} />
            : record ? (
              <>
                {error ? <ErrorState compact title="Prikazani su posljednji dostupni podaci"
                  message={error} onRetry={reload} isRetrying={finances.isLoading} /> : null}
                {renderView(view, record, viewProps)}
              </>
            ) : pending}
        </GameTabPanels>
      </div>
    );
  }
  if (!record) return pending;
  const shortage = resolveShortage(record);
  const openBudgets = () => openView('budgets');
  const openDebts = () => openView('debts');
  const actions = {
    inflow: { label: 'Knjiga prihoda', open: () => openLedger('income') },
    outflow: { label: 'Knjiga rashoda', open: () => openLedger('expense') },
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
          <div><strong>Budžet ne pokriva sljedeći obračun.</strong> <span>{shortage.text} Rate će kasniti ili će budžet otići u minus.</span></div>
          <GameButton size="small" onClick={openBudgets}>Raspodjela budžeta</GameButton>
          {memberReadOnly ? null : <GameButton size="small" onClick={openDebts}>Dugovi i krediti</GameButton>}
        </div>
      ) : null}
      {isConfederation ? (
        <StateLastTurnSpendCard expenses={record.expenses} isConfederation />
      ) : null}
      <div className="se-nav">{navigation}</div>
      <GameTabPanels tabs={views} groupId={groupId} activeKey={view}>
        {renderView(view, record, viewProps)}
      </GameTabPanels>
    </div>
  );
}

export default StateEconomyTab;
