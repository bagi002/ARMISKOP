import { useState } from 'react';
import { formatTransferAmount } from '../../../utils/stateBudgetDeskUi';
import { fillRemainder, resolvePotMeta } from '../../../utils/stateBudgetPotsUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { DataTable, EmptyState, GameButton, GameModal } from '../../ui';
import ConfederationBudgetRecommendationCard from '../ConfederationBudgetRecommendationCard';
import StateBudgetTransferForm from '../StateBudgetTransferForm';

const percent = (value, signed = false) => value == null ? '—' : `${signed && value > 0 ? '+' : ''}${value}%`;

function BudgetDraftTable({ draft, canEdit, selected, onSelect }) {
  const columns = [
    { key: 'label', label: 'Kasa', render: (row) => (
      <button type="button" className="ks-finance-row-button" aria-pressed={row.key === selected} onClick={() => onSelect(row.key)}>
        {row.label}
      </button>
    ) },
    { key: 'share', label: 'Važi sada', render: ({ share }) => percent(share), numeric: true },
    { key: 'value', label: 'Nacrt', render: (row) => canEdit ? (
      <input type="number" min="0" max="100" step="1" aria-label={`Nacrt za ${row.label}`} value={draft.values[row.key]}
        disabled={draft.saving} onFocus={() => onSelect(row.key)} onChange={(event) => draft.change({ ...draft.values, [row.key]: event.target.value })} />
    ) : '—', numeric: true },
    { key: 'delta', label: 'Razlika', render: ({ value, share }) => percent(value === null ? null : value - share, true), numeric: true },
    { key: 'minimum', label: 'Minimum', render: ({ minimumShare }) => percent(minimumShare), numeric: true },
    { key: 'balance', label: 'Stanje kase', render: ({ balance }) => formatSettlementAmount(balance), numeric: true },
    { key: 'after', label: 'Poslije obračuna', render: ({ draftAfter, currentAfter }) => formatSettlementAmount(canEdit ? draftAfter : currentAfter), numeric: true }
  ];
  const visibleColumns = canEdit ? columns : columns.filter(({ key }) => key !== 'value' && key !== 'delta');
  return (
    <DataTable className="ks-budget-draft-table" columns={visibleColumns} rows={draft.preview.rows} rowKey="key"
      label="Raspodjela priliva po kasama" selectedKey={selected} />
  );
}

function BudgetPotDetail({ pot, canEdit, onTransfer }) {
  if (!pot) return null;
  return (
    <section className="ks-budget-pot-detail">
      <h4>{pot.label}</h4>
      <p className="ks-tone-quiet">{resolvePotMeta(pot.key).pays}</p>
      <dl>
        <div><dt>Trenutno u kasi</dt><dd>{formatSettlementAmount(pot.balance)}</dd></div>
        <div><dt>Dospjele obaveze</dt><dd>{formatSettlementAmount(pot.mandatory)}</dd></div>
        <div><dt>Obavezni minimum</dt><dd>{percent(pot.minimumShare)}</dd></div>
      </dl>
      <table className="ui-table ks-budget-pot-preview">
        <thead><tr><th scope="col">Sljedeći obračun</th><th scope="col">Važi sada</th>{canEdit ? <th scope="col">Ako sačuvaš</th> : null}</tr></thead>
        <tbody>
          <tr><th scope="row">Udio u prilivu</th><td>{percent(pot.share)}</td>{canEdit ? <td>{percent(pot.applied)}</td> : null}</tr>
          <tr><th scope="row">Očekivani priliv</th><td>{formatSettlementAmount(pot.currentIncome)}</td>{canEdit ? <td>{formatSettlementAmount(pot.draftIncome)}</td> : null}</tr>
          <tr><th scope="row">Poslije plaćanja</th><td>{formatSettlementAmount(pot.currentAfter)}</td>{canEdit ? <td>{formatSettlementAmount(pot.draftAfter)}</td> : null}</tr>
        </tbody>
      </table>
      <div className="ks-finance-actions">
        {pot.key === 'military' && canEdit ? <GameButton size="small" to={{ search: '?tab=defense&defenseView=budgets' }}>Budžeti vojski</GameButton> : null}
        {canEdit ? <GameButton size="small" onClick={() => onTransfer(pot.key)}>Prenesi između kasa</GameButton> : null}
      </div>
    </section>
  );
}

function StateBudgetDesk({ budgets, draft, simulationId, stateId, isConfederation, canEdit, onChanged, onSettlement, onReturnToLedger, refreshError, onRetry }) {
  const { selected, setSelected } = draft;
  const [transfer, setTransfer] = useState(null);
  const [isTransferring, setTransferring] = useState(false);
  if (!budgets?.enabled) return <EmptyState title="Budžet nije podijeljen" message="Ova država nema namjenske kase." />;
  const pot = draft.preview.rows.find(({ key }) => key === selected) ?? draft.preview.rows[0];
  return (
    <div className="ks-budget-desk">
      <div className="ks-plate ks-budget-work">
        <header className="ks-finance-header">
          <div>
            <h3>Raspodjela priliva</h3>
            <p>U kasama <strong>{formatSettlementAmount(budgets.total)}</strong> · Očekivani priliv <strong>{formatSettlementAmount(budgets.expectedIncome)}</strong></p>
          </div>
          <GameButton size="small" onClick={onReturnToLedger ?? onSettlement}>
            {onReturnToLedger ? 'Nazad na stavku u Knjizi' : 'Nazad u obračun'}
          </GameButton>
        </header>
        <div className="ks-scroll ks-budget-scroll">
          {refreshError ? <p className="ks-finance-notice ks-tone-bad" role="status">
            {refreshError} <GameButton size="small" onClick={onRetry}>Osvježi podatke</GameButton>
          </p> : null}
          {canEdit ? null : <p className="ks-finance-notice">Samo pregled. Raspodjelu i prenose može mijenjati vlasnik konfederacije.</p>}
          <BudgetDraftTable draft={draft} canEdit={canEdit} selected={pot?.key} onSelect={setSelected} />
          {canEdit ? (
            <p className="ks-finance-notice" role="status">
              {draft.preview.message || (draft.dirty ? 'Nacrt ima ukupno 100% i spreman je za čuvanje.' : 'Važeća raspodjela · 100%')}
            </p>
          ) : null}
          {draft.notice ? <p role="status" className={`ks-finance-notice ks-tone-${draft.notice.tone}`}>{draft.notice.text}</p> : null}
        </div>
        {canEdit ? (
          <div className="ks-finance-actions ks-budget-footer">
            <GameButton size="small" onClick={() => draft.change(fillRemainder(draft.values))}
              disabled={draft.saving || draft.preview.total === 100}>Dopuni do 100%</GameButton>
            <GameButton size="small" onClick={() => draft.change(null)} disabled={draft.saving || !draft.dirty}>Poništi nacrt</GameButton>
            <GameButton size="small" variant="primary" onClick={draft.save} busy={draft.saving}
              disabled={!draft.preview.valid || !draft.dirty}>Sačuvaj raspodjelu</GameButton>
          </div>
        ) : null}
      </div>
      <aside className="ks-plate ks-scroll ks-budget-inspector">
        <BudgetPotDetail pot={pot} canEdit={canEdit} onTransfer={setTransfer} />
        {isConfederation ? null : <ConfederationBudgetRecommendationCard simulationId={simulationId} stateId={stateId} />}
      </aside>
      <GameModal isOpen={canEdit && transfer !== null} eyebrow="Raspodjela" title="Prenos između kasa" size="wide" onClose={isTransferring ? undefined : () => setTransfer(null)}>
        <StateBudgetTransferForm desk initialPot={transfer} simulationId={simulationId} stateId={stateId} categories={budgets.categories}
          onChanged={onChanged} onBusyChange={setTransferring} onDone={(amount) => {
            draft.setNotice({ tone: 'good', text: `Preneseno ${formatTransferAmount(amount)} između kasa.` });
            setTransfer(null);
          }} />
      </GameModal>
    </div>
  );
}

export default StateBudgetDesk;
