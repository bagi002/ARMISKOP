import { useCallback, useEffect, useId, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import useBudgetDeskDraft from '../../hooks/useBudgetDeskDraft';
import useBudgetDraftExit from '../../hooks/useBudgetDraftExit';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { economyViewSearch, resolveEconomyView, resolveEconomyViews, resolveLedgerKind } from '../../utils/stateEconomyViewUi';
import { buildEconomyKpis, resolveShortage } from '../../utils/stateMoneyFlowUi';
import { resolveDeskSettlement } from '../../utils/stateSettlementDeskUi';
import { gameTabIds } from '../../utils/uiKit';
import { ModuleBar } from '../komanda';
import { ConfirmDialog, ErrorState, GameButton, GameTabPanels, GameTabs, LoadingState } from '../ui';
import StateTaskOverview from './StateTaskOverview';
import StateLastTurnSpendCard from './economy/StateLastTurnSpendCard';
import StateBudgetDesk from './economy/StateBudgetDesk';
import StateSettlementDesk from './economy/StateSettlementDesk';
import { StateSettlementStrip } from './economy/StateSettlementSheet';
import StateLedgerDesk from './economy/StateLedgerDesk';
import StateEconomyReport from './StateEconomyReport';
import ConfederationEconomyDesk from './ConfederationEconomyDesk';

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
  const viewOptions = useMemo(() => ({ memberReadOnly, desk }), [memberReadOnly, desk]);
  const views = useMemo(() => resolveEconomyViews(isConfederation, viewOptions), [isConfederation, viewOptions]);
  const ledgerParam = searchParams.get('ledger');
  const view = resolveEconomyView(searchParams.get('view'), isConfederation, { ...viewOptions, ledgerParam });
  const ledgerKind = resolveLedgerKind(ledgerParam, searchParams.get('view'));
  const ledgerView = desk ? 'ledger' : 'flow';
  const canEditBudgets = desk && multiplayer.ownsState(Number(stateId));
  const budgetsChanged = (budgets) => {
    finances.updateBudgets?.(budgets);
    reload();
  };
  const draft = useBudgetDeskDraft({ budgets: desk ? record?.budgets : null, simulationId, stateId, canEdit: canEditBudgets, onChanged: budgetsChanged });
  const draftExit = useBudgetDraftExit(draft.dirty);

  const openView = (key, ledger) => setSearchParams((current) => {
    const next = economyViewSearch(current, key, ledger ?? (desk && key === 'ledger' ? ledgerKind : undefined));
    if (desk) {
      next.delete('ledgerReturn');
      if (ledger && ledger !== ledgerKind) next.delete('entry');
    }
    return next;
  }, { replace: true });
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
  const editLedger = (selection) => setSearchParams((current) => {
    const next = new URLSearchParams(current);
    next.set('view', 'ledger');
    for (const [key, value] of Object.entries(selection)) {
      if (value == null) next.delete(key);
      else next.set(key, value);
    }
    return next;
  }, { replace: true });
  const openRelated = (key) => {
    setDestination(key);
    setSearchParams((current) => {
      const next = new URLSearchParams(current);
      next.set('view', key);
      next.set('ledger', ledgerKind);
      next.set('ledgerReturn', '1');
      return next;
    });
  };

  const pending = error
    ? <ErrorState message={error} onRetry={reload} isRetrying={finances.isLoading} />
    : <LoadingState message="Učitavanje ekonomije…" />;
  const tabs = draft.dirty ? views.map((item) => item.key === 'budgets' ? { ...item, badge: 'Nacrt' } : item) : views;
  const navigation = <GameTabs tabs={tabs} groupId={groupId} activeKey={view} onChange={openView} label="Teme ekonomije" />;
  const viewProps = {
    simulationId,
    stateId,
    onChanged: reload,
    hideLastTurn: isConfederation,
    ledger: {
      ledgerKind,
      onLedgerKindChange: (kind) => openView(ledgerView, kind),
      onOpenLedger: openLedger,
      isLedgerRequested,
      onLedgerShown: clearLedgerRequest
    }
  };

  if (desk) {
    const returnToLedger = searchParams.get('ledgerReturn') === '1' && view !== 'ledger'
      ? () => openLedger(ledgerKind) : null;
    const settlement = resolveDeskSettlement(record, state?.budget);
    let panel = pending;
    let full = true;
    if (view === 'flow') {
      panel = <StateSettlementDesk record={record} settlement={settlement} views={views}
        onOpenView={openDeskView} onOpenLedger={openLedger} />;
    } else if (record && view === 'budgets') {
      panel = <StateBudgetDesk budgets={record.budgets} draft={draft} simulationId={simulationId} stateId={stateId}
        isConfederation={isConfederation} canEdit={canEditBudgets} onChanged={budgetsChanged}
        onSettlement={() => openDeskView('flow')} onReturnToLedger={returnToLedger} refreshError={error} onRetry={reload} />;
    } else if (record && view === 'ledger') {
      panel = <StateLedgerDesk record={record} kind={ledgerKind} views={views}
        selection={{ period: searchParams.get('period'), entry: searchParams.get('entry') }}
        updateSelection={editLedger} onOpenRelated={openRelated} needsFocus={isLedgerRequested} onFocused={clearLedgerRequest} refreshError={error} onRetry={reload} />;
    } else if (record && view === 'confederation') {
      panel = <ConfederationEconomyDesk key={`${simulationId}/${stateId}`} simulationId={simulationId}
        stateId={stateId} record={record} onChanged={reload} refreshError={error}
        isLoading={finances.isLoading} onReturnToLedger={returnToLedger} />;
    } else {
      full = false;
      if (record) panel = (
        <>
          {returnToLedger ? <GameButton size="small" onClick={returnToLedger}>Nazad na stavku u Knjizi</GameButton> : null}
          {error ? <ErrorState compact title="Prikazani su posljednji dostupni podaci"
            message={error} onRetry={reload} isRetrying={finances.isLoading} /> : null}
          <StateEconomyReport view={view} record={record} {...viewProps} />
        </>
      );
    }
    return (
      <div className="ks-economy">
        <ModuleBar className="ks-economy-bar" tabs={navigation}>
          <StateSettlementStrip settlement={settlement} simulation={record?.simulation ?? simulation}
            stale={Boolean(record && (finances.isLoading || error))} isLoading={finances.isLoading} error={error} onRetry={reload} />
        </ModuleBar>
        <GameTabPanels tabs={tabs} groupId={groupId} activeKey={view} className={full ? 'ks-economy-active' : 'ks-economy-report ks-plate ks-scroll'}>
          {panel}
        </GameTabPanels>
        <ConfirmDialog isOpen={draftExit.isOpen} uiStyle="komanda" title="Napustiti raspodjelu bez čuvanja?"
          message="Nesačuvani nacrt ove države biće odbačen." confirmLabel="Napusti bez čuvanja" cancelLabel="Nastavi uređivanje"
          tone="red" onConfirm={draftExit.confirm} onCancel={draftExit.cancel} />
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
        <StateEconomyReport view={view} record={record} {...viewProps} />
      </GameTabPanels>
    </div>
  );
}

export default StateEconomyTab;
