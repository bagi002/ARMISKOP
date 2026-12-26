import { useId, useMemo } from 'react';
import useBudgetDeskDraft from '../../hooks/useBudgetDeskDraft';
import useBudgetDraftExit from '../../hooks/useBudgetDraftExit';
import useEconomyNavigation from '../../hooks/useEconomyNavigation';
import { useMultiplayer } from '../../context/MultiplayerContext';
import { resolveDutyFilter, resolveEconomyViews } from '../../utils/stateEconomyViewUi';
import { resolveDeskSettlement } from '../../utils/stateSettlementDeskUi';
import { ModuleBar } from '../komanda';
import { ConfirmDialog, ErrorState, GameTabPanels, GameTabs, LoadingState } from '../ui';
import StateDutiesDesk from './economy/StateDutiesDesk';
import StateMoneyDesk from './economy/StateMoneyDesk';
import { StateSettlementStrip } from './economy/StateSettlementSheet';
import StateLedgerDesk from './economy/StateLedgerDesk';
import ConfederationEconomyDesk from './ConfederationEconomyDesk';

// Sekcija "Ekonomija" (REQ-SW-623; ranije REQ-SW-263..265, 269, 533): pokazatelji obracuna, upozorenje o manjku
// sa akcijama i cetiri teme (Tok novca, Budzeti, Dugovi i krediti, Obaveze; za konfederaciju i Konfederacija).
// Clanica KF (REQ-SW-651): samo Tok novca i Budzeti, sve read-only. Republika u Budzetima vidi preporuku KF (REQ-SW-880).
// Vrstu knjige odredjuje samo URL (?ledger=); precica uz to trazi da se knjiga pokaze i dobije fokus (REQ-SW-1193).
// Komandni sto (REQ-SW-1387): Novac (obračun i raspodjela), Obaveze (dugovi, rate, održavanje, UN), Knjiga i Konfederacija;
// stare vrijednosti ?view= ostaju u adresi i biraju dio kartice (raspodjelu, odnosno filter obaveza).
// Finansije ucitava stranica drzave (REQ-SW-621, useStateFinances).
function StateEconomyTab({ simulationId, stateId, finances, statistics, state, simulation }) {
  const { record, error, reload } = finances;
  const groupId = useId();
  const multiplayer = useMultiplayer();
  const isConfederation = Boolean(record?.state?.isConfederation ?? state?.isConfederation);
  const memberReadOnly = Boolean(
    multiplayer.usesSeats
    && !multiplayer.ownsState?.(Number(stateId))
    && multiplayer.isMemberOfConfederation?.(Number(stateId))
  );
  const viewOptions = useMemo(() => ({ memberReadOnly }), [memberReadOnly]);
  const views = useMemo(() => resolveEconomyViews(isConfederation, viewOptions), [isConfederation, viewOptions]);
  const canEditBudgets = multiplayer.ownsState(Number(stateId));
  const budgetsChanged = (budgets) => {
    finances.updateBudgets?.(budgets);
    reload();
  };
  const draft = useBudgetDeskDraft({ budgets: record?.budgets, simulationId, stateId, canEdit: canEditBudgets, onChanged: budgetsChanged });
  const draftExit = useBudgetDraftExit(draft.dirty);

  const navigator = useEconomyNavigation({ groupId, isConfederation, viewOptions, onSelectPot: draft.setSelected });
  const { view, ledgerKind, openView, openLedger, editDuty, isLedgerRequested, clearLedgerRequest } = navigator;

  const pending = error
    ? <ErrorState message={error} onRetry={reload} isRetrying={finances.isLoading} />
    : <LoadingState message="Učitavanje ekonomije…" />;
  const tabs = draft.dirty ? views.map((item) => item.key === 'flow' ? { ...item, badge: 'Nacrt' } : item) : views;
  const navigation = <GameTabs tabs={tabs} groupId={groupId} activeKey={view} onChange={openView} label="Teme ekonomije" />;

  const returnToLedger = navigator.hasLedgerReturn ? () => openLedger(ledgerKind) : null;
  const settlement = resolveDeskSettlement(record, state?.budget);
  let panel = pending;
  if (view === 'flow') {
    panel = <StateMoneyDesk record={record} statistics={statistics} settlement={settlement} draft={draft} views={views} simulationId={simulationId} stateId={stateId}
      isConfederation={isConfederation} canEdit={canEditBudgets && Boolean(record) && record.budgets?.enabled !== false} showsPot={navigator.viewParam === 'budgets'}
      onChanged={budgetsChanged} onOpenView={navigator.openDeskView} onOpenLedger={openLedger} onReturnToLedger={returnToLedger} refreshError={error} onRetry={reload} />;
  } else if (record && view === 'obligations') {
    panel = <StateDutiesDesk record={record} simulationId={simulationId} stateId={stateId} filter={resolveDutyFilter(navigator.viewParam)}
      selectedId={navigator.dutyId} onSelect={(duty) => editDuty({ duty })}
      onFilter={(key) => editDuty({ view: key === 'all' ? 'obligations' : key, duty: null })}
      onChanged={reload} onOpenLedger={openLedger} onReturnToLedger={returnToLedger} refreshError={error} isLoading={finances.isLoading} />;
  } else if (record && view === 'ledger') {
    panel = <StateLedgerDesk record={record} kind={ledgerKind} views={views}
      selection={navigator.ledgerSelection} updateSelection={navigator.editLedger} onOpenRelated={navigator.openRelated}
      needsFocus={isLedgerRequested} onFocused={clearLedgerRequest} refreshError={error} onRetry={reload} />;
  } else if (record && view === 'confederation') {
    panel = <ConfederationEconomyDesk key={`${simulationId}/${stateId}`} simulationId={simulationId}
      stateId={stateId} record={record} onChanged={reload} refreshError={error}
      isLoading={finances.isLoading} onReturnToLedger={returnToLedger} />;
  }
  return (
    <div className="ks-economy">
      <ModuleBar className="ks-economy-bar" tabs={navigation}>
        <StateSettlementStrip settlement={settlement} simulation={record?.simulation ?? simulation}
          stale={Boolean(record && (finances.isLoading || error))} isLoading={finances.isLoading} error={error} onRetry={reload} />
      </ModuleBar>
      <GameTabPanels tabs={tabs} groupId={groupId} activeKey={view} className="ks-economy-active">
        {panel}
      </GameTabPanels>
      <ConfirmDialog isOpen={draftExit.isOpen} title="Napustiti raspodjelu bez čuvanja?"
        message="Nesačuvani nacrt ove države biće odbačen." confirmLabel="Napusti bez čuvanja" cancelLabel="Nastavi uređivanje"
        tone="red" onConfirm={draftExit.confirm} onCancel={draftExit.cancel} />
    </div>
  );
}

export default StateEconomyTab;
