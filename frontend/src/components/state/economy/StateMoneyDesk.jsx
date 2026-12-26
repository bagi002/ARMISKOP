import { useEffect, useId, useMemo, useState } from 'react';
import { formatTransferAmount } from '../../../utils/stateBudgetDeskUi';
import { buildMoneyStream, describePotCard } from '../../../utils/stateMoneyStreamUi';
import { buildSettlementEntries, resolveSettlementEntry } from '../../../utils/stateSettlementDeskUi';
import { GameButton, GameModal } from '../../ui';
import ConfederationBudgetRecommendationCard from '../ConfederationBudgetRecommendationCard';
import StateBudgetTransferForm from '../StateBudgetTransferForm';
import { BudgetPotDetail, SettlementEntryDetail } from './StateMoneyInspector';
import StateCashHistory from './StateCashHistory';
import StateMoneyStream from './StateMoneyStream';
import StatePotCards from './StatePotCards';
import StateSuggestions from './StateSuggestions';
import { StateConfirmedSettlement } from './StateSettlementSheet';

// Prenos je uvijek vidljiv uz raspodjelu, a ne samo u detalju kase (REQ-SW-1481, Issue #1110).
function BudgetFooter({ draft, onTransfer }) {
  return (
    <div className="ks-finance-actions ks-budget-footer">
      <GameButton size="small" onClick={onTransfer} disabled={draft.saving}>Prebaci novac između kasa</GameButton>
      <GameButton size="small" onClick={draft.reset} disabled={draft.saving || !draft.dirty}>Poništi nacrt</GameButton>
      <GameButton size="small" variant="primary" onClick={draft.save} busy={draft.saving}
        disabled={!draft.preview.valid || !draft.dirty}>Sačuvaj raspodjelu</GameButton>
    </div>
  );
}

// Kartica „Novac“ (REQ-SW-1387, REQ-SW-1425): slika toka novca, ispod nje kase kao kartice sa raspodjelom,
// a desno detalj izabrane kase ili stavke. `showsPot` otvara detalj kase (stara adresa ?view=budgets).
function StateMoneyDesk({ record, statistics, settlement, draft, views, simulationId, stateId, isConfederation, canEdit, showsPot, onChanged, onOpenView, onOpenLedger, onReturnToLedger, refreshError, onRetry }) {
  const budgets = record?.budgets;
  const [entryId, setEntryId] = useState(null);
  const [isPot, setPot] = useState(showsPot);
  const [transfer, setTransfer] = useState(null);
  const [isTransferring, setTransferring] = useState(false);
  const detailId = useId();
  useEffect(() => { if (showsPot) setPot(true); }, [showsPot]);

  const { rows: draftRows } = draft.preview;
  const ministerForecast = record?.ministerForecast;
  const rows = useMemo(() => draftRows.map((row) => describePotCard(row, ministerForecast)), [draftRows, ministerForecast]);
  const pot = rows.find(({ key }) => key === draft.selected) ?? rows[0];
  const potShown = isPot && Boolean(pot);
  const entries = useMemo(() => buildSettlementEntries(record), [record]);
  const stream = useMemo(() => buildMoneyStream({ entries, rows, ministerForecast }), [entries, ministerForecast, rows]);
  const entry = resolveSettlementEntry(entries, entryId, settlement.after);
  const selectPot = (key) => {
    draft.setSelected(key);
    setPot(true);
  };
  const selectEntry = (id) => {
    setEntryId(id);
    setPot(false);
  };

  return (
    <div className="ks-economy-work ks-money-desk">
      <div className="ks-plate ks-budget-work">
        <header className="ks-finance-header">
          <div>
            <h3>Novac po kasama</h3>
            <p><strong>Procjena sljedećeg obračuna.</strong> Debljina trake je iznos.</p>
          </div>
          {onReturnToLedger ? <GameButton size="small" onClick={onReturnToLedger}>Nazad na stavku u Knjizi</GameButton> : null}
        </header>
        <div className="ks-scroll ks-economy-money">
          {refreshError && record ? <p className="ks-finance-notice ks-tone-bad" role="status">
            {refreshError} <GameButton size="small" onClick={onRetry}>Osvježi podatke</GameButton>
          </p> : null}
          <StateMoneyStream stream={stream} settlement={settlement} selectedEntry={entry?.id} selectedPot={potShown ? pot.key : null} detailId={detailId}
            shortPots={new Set(rows.filter(({ isShort }) => isShort).map(({ key }) => key))} onSelectEntry={selectEntry} onSelectPot={selectPot} />
          {rows.length ? (
            <>
              <StatePotCards pots={rows} draft={draft} canEdit={canEdit} selected={potShown ? pot.key : null} onSelect={selectPot} />
              {draft.notice ? <p role="status" className={`ks-finance-notice ks-tone-${draft.notice.tone}`}>{draft.notice.text}</p> : null}
            </>
          ) : <p className="ks-tone-quiet">{record ? 'Budžet nije podijeljen: ova država nema namjenske kase.' : 'Raspodjela nije dostupna.'}</p>}
        </div>
        {rows.length ? (
          <div className="ks-money-save">
            <p className="ks-finance-notice" role={canEdit ? 'status' : undefined}>
              {canEdit ? draft.balance.limit || draft.preview.message || (draft.dirty ? 'Nacrt ima ukupno 100% i spreman je za čuvanje.' : 'Važeća raspodjela · 100%. Pomjeri klizač, a ostale kase se same poravnaju.')
                : `Samo pregled. Raspodjelu i prenose može mijenjati vlasnik ${isConfederation ? 'konfederacije' : 'države'}.`}
            </p>
            {canEdit ? <BudgetFooter draft={draft} onTransfer={() => setTransfer(pot.key)} /> : null}
          </div>
        ) : null}
      </div>
      <aside className="ks-plate ks-scroll ks-economy-side ks-budget-inspector">
        <section id={detailId}>
          {potShown ? <BudgetPotDetail pot={pot} canEdit={canEdit} onTransfer={setTransfer} /> : (
            <>
              <h4>Detalj stavke</h4>
              <div className="ks-economy-detail" aria-live="polite">
                <SettlementEntryDetail entry={entry} views={views} onOpenView={onOpenView} onOpenLedger={onOpenLedger} />
              </div>
            </>
          )}
        </section>
        <StateConfirmedSettlement record={record} onOpenLedger={onOpenLedger} />
        {record?.simulation ? <StateCashHistory statistics={statistics} stateId={stateId} turnNumber={record.simulation.turnNumber} settlement={settlement} /> : null}
        {canEdit ? <StateSuggestions simulationId={simulationId} suggestions={record?.suggestions} onOpenDuty={(duty) => onOpenView('debts', duty)} /> : null}
        {record && !isConfederation ? <ConfederationBudgetRecommendationCard simulationId={simulationId} stateId={stateId} /> : null}
      </aside>
      <GameModal isOpen={canEdit && transfer !== null} eyebrow="Raspodjela" title="Prenos između kasa" size="wide" onClose={isTransferring ? undefined : () => setTransfer(null)}>
        <StateBudgetTransferForm initialPot={transfer} simulationId={simulationId} stateId={stateId} categories={budgets?.categories ?? []}
          onChanged={onChanged} onBusyChange={setTransferring} onDone={(amount) => {
            draft.setNotice({ tone: 'good', text: `Preneseno ${formatTransferAmount(amount)} između kasa.` });
            setTransfer(null);
          }} />
      </GameModal>
    </div>
  );
}

export default StateMoneyDesk;
