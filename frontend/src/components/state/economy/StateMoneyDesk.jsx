import { useEffect, useId, useState } from 'react';
import { formatTransferAmount } from '../../../utils/stateBudgetDeskUi';
import { fillRemainder } from '../../../utils/stateBudgetPotsUi';
import { buildSettlementEntries, formatSettlementAmount, resolveSettlementEntry } from '../../../utils/stateSettlementDeskUi';
import { GameButton, GameModal } from '../../ui';
import ConfederationBudgetRecommendationCard from '../ConfederationBudgetRecommendationCard';
import StateBudgetTransferForm from '../StateBudgetTransferForm';
import { BudgetPotDetail, SettlementEntryDetail } from './StateMoneyInspector';
import StateMoneyTable from './StateMoneyTable';
import { StateConfirmedSettlement } from './StateSettlementSheet';

// Traka udjela u boji namjenskih kasa; prati nacrt dok je zbir 100%.
function AllocationRibbon({ rows, valid }) {
  return (
    <div className="ks-economy-ribbon" aria-hidden="true">
      {rows.map(({ key, share, applied }) => ({ key, size: valid ? applied : share })).filter(({ size }) => size > 0)
        .map(({ key, size }) => <i key={key} data-pot={key} style={{ flexGrow: size }} />)}
    </div>
  );
}

function SettlementEntries({ title, entries, available, selected, onSelect, detailId }) {
  const headingId = useId();
  return (
    <section aria-labelledby={headingId}>
      <h4 id={headingId}>{title}</h4>
      {entries.length ? (
        <ul className="ks-economy-entries">
          {entries.map((entry) => (
            <li key={entry.id}>
              <button type="button" aria-pressed={entry.id === selected} aria-controls={detailId} onClick={() => onSelect(entry.id)}>
                <span>{entry.label}</span>
                <strong>{formatSettlementAmount(entry.amount)}</strong>
              </button>
            </li>
          ))}
        </ul>
      ) : <p className="ks-economy-empty">{available ? 'Nema stavki za obračun.' : 'Podaci nisu dostupni.'}</p>}
    </section>
  );
}

function BudgetFooter({ draft }) {
  return (
    <div className="ks-finance-actions ks-budget-footer">
      <GameButton size="small" onClick={() => draft.change(fillRemainder(draft.values))}
        disabled={draft.saving || draft.preview.total === 100}>Dopuni do 100%</GameButton>
      <GameButton size="small" onClick={() => draft.change(null)} disabled={draft.saving || !draft.dirty}>Poništi nacrt</GameButton>
      <GameButton size="small" variant="primary" onClick={draft.save} busy={draft.saving}
        disabled={!draft.preview.valid || !draft.dirty}>Sačuvaj raspodjelu</GameButton>
    </div>
  );
}

// Kartica „Novac“ (REQ-SW-1387): obračun i raspodjela po kasama u istoj tabeli, ispod njih stavke obračuna,
// a desno detalj izabrane kase ili stavke. `showsPot` otvara detalj kase (stara adresa ?view=budgets).
function StateMoneyDesk({ record, settlement, draft, views, simulationId, stateId, isConfederation, canEdit, showsPot, onChanged, onOpenView, onOpenLedger, onReturnToLedger, refreshError, onRetry }) {
  const budgets = record?.budgets;
  const [entryId, setEntryId] = useState(null);
  const [isPot, setPot] = useState(showsPot);
  const [transfer, setTransfer] = useState(null);
  const [isTransferring, setTransferring] = useState(false);
  const detailId = useId();
  useEffect(() => { if (showsPot) setPot(true); }, [showsPot]);

  const { rows } = draft.preview;
  const pot = rows.find(({ key }) => key === draft.selected) ?? rows[0];
  const potShown = isPot && Boolean(pot);
  const entries = buildSettlementEntries(record);
  const entry = resolveSettlementEntry(entries, entryId, settlement.after);
  const selectPot = (key) => {
    draft.setSelected(key);
    setPot(true);
  };
  const selectEntry = (id) => {
    setEntryId(id);
    setPot(false);
  };
  const listProps = { selected: potShown ? null : entry?.id, onSelect: selectEntry, detailId };

  return (
    <div className="ks-economy-work ks-money-desk">
      <div className="ks-plate ks-budget-work">
        <header className="ks-finance-header">
          <div>
            <h3>Novac po kasama</h3>
            {budgets ? <p>U kasama <strong>{formatSettlementAmount(budgets.total ?? settlement.budget)}</strong> · Očekivani priliv <strong>{formatSettlementAmount(budgets.expectedIncome)}</strong></p> : null}
          </div>
          {onReturnToLedger ? <GameButton size="small" onClick={onReturnToLedger}>Nazad na stavku u Knjizi</GameButton> : null}
        </header>
        <div className="ks-scroll ks-economy-money ks-economy-allocation">
          {refreshError && record ? <p className="ks-finance-notice ks-tone-bad" role="status">
            {refreshError} <GameButton size="small" onClick={onRetry}>Osvježi podatke</GameButton>
          </p> : null}
          {rows.length ? (
            <>
              <AllocationRibbon rows={rows} valid={draft.preview.valid} />
              <StateMoneyTable draft={draft} canEdit={canEdit} selected={potShown ? pot.key : null} onSelect={selectPot} />
              {canEdit ? (
                <p className="ks-finance-notice" role="status">
                  {draft.preview.message || (draft.dirty ? 'Nacrt ima ukupno 100% i spreman je za čuvanje.' : 'Važeća raspodjela · 100%')}
                </p>
              ) : <p className="ks-finance-notice">Samo pregled. Raspodjelu i prenose može mijenjati vlasnik {isConfederation ? 'konfederacije' : 'države'}.</p>}
              {draft.notice ? <p role="status" className={`ks-finance-notice ks-tone-${draft.notice.tone}`}>{draft.notice.text}</p> : null}
              {canEdit ? <BudgetFooter draft={draft} /> : null}
            </>
          ) : <p className="ks-tone-quiet">{record ? 'Budžet nije podijeljen: ova država nema namjenske kase.' : 'Raspodjela nije dostupna.'}</p>}
          <div className="ks-economy-flows">
            <SettlementEntries title="Očekivani prilivi" entries={entries.income} available={settlement.inflow !== null} {...listProps} />
            <SettlementEntries title="Dospjela plaćanja" entries={entries.expense} available={settlement.outflow !== null} {...listProps} />
          </div>
        </div>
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
        {record && !isConfederation ? <ConfederationBudgetRecommendationCard simulationId={simulationId} stateId={stateId} /> : null}
      </aside>
      <GameModal isOpen={canEdit && transfer !== null} eyebrow="Raspodjela" title="Prenos između kasa" size="wide" onClose={isTransferring ? undefined : () => setTransfer(null)}>
        <StateBudgetTransferForm desk initialPot={transfer} simulationId={simulationId} stateId={stateId} categories={budgets?.categories ?? []}
          onChanged={onChanged} onBusyChange={setTransferring} onDone={(amount) => {
            draft.setNotice({ tone: 'good', text: `Preneseno ${formatTransferAmount(amount)} između kasa.` });
            setTransfer(null);
          }} />
      </GameModal>
    </div>
  );
}

export default StateMoneyDesk;
