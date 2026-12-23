import { useEffect, useState } from 'react';
import { useMultiplayer } from '../../../context/MultiplayerContext';
import useArmyBudgets from '../../../hooks/useArmyBudgets';
import useShareBalance from '../../../hooks/useShareBalance';
import { equalSharesDraft, parseSharesDraft, sharesDraftFromView } from '../../../utils/armyBudgetUi';
import { UNASSIGNED_KEY, buildArmyBudgetRows, formatShareDelta, summarizeArmyBudgets } from '../../../utils/defenseArmyBudgetsUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { ShareSlider } from '../../komanda';
import { DataTable, EmptyState, ErrorState, GameButton, GameModal, LoadingState } from '../../ui';
import ArmyBudgetTransferForm from '../../state/armyBudget/ArmyBudgetTransferForm';
import DefenseArmyBudgetDetail from './DefenseArmyBudgetDetail';

function ArmyBudgetTable({ rows, draft, balance, canEdit, saving, selected, onSelect }) {
  const columns = [
    { key: 'label', label: 'Vojska', render: (row) => (
      <button type="button" className="ks-finance-row-button" aria-pressed={row.key === selected} onClick={() => onSelect(row.key)}>{row.label}</button>
    ) },
    { key: 'share', label: 'Važi sada', render: ({ share }) => `${share}%`, numeric: true },
    { key: 'value', label: 'Nacrt', render: (row) => row.army && canEdit ? (
      <ShareSlider label={row.label} value={draft[row.key] ?? '0'} limits={balance.limitsOf(row.key)} isLocked={balance.isLocked(row.key)}
        isDisabled={saving} onMove={(value) => balance.move(row.key, value)} onToggleLock={() => balance.toggleLock(row.key)}
        onFocus={() => onSelect(row.key)} />
    ) : `${row.value}%`, numeric: true },
    { key: 'delta', label: 'Razlika', render: ({ delta }) => formatShareDelta(delta), numeric: true },
    { key: 'balance', label: 'Stanje', render: ({ balance }) => <span className={balance < 0 ? 'ks-tone-bad' : undefined}>{formatSettlementAmount(balance)}</span>, numeric: true },
    { key: 'obligations', label: 'Obaveze / potez', render: ({ obligations }) => obligations === null ? '—' : formatSettlementAmount(-obligations), numeric: true },
    { key: 'coverage', label: 'Pokrivenost', render: ({ coverage }) => coverage ? <span className={`ks-tone-${coverage.tone}`}>{coverage.text}</span> : '—' }
  ];
  const visible = canEdit ? columns : columns.filter(({ key }) => key !== 'value' && key !== 'delta');
  return <DataTable className="ks-budget-draft-table ks-defense-budget-table" columns={visible} rows={rows} rowKey="key" label="Budžeti vojski" selectedKey={selected} />;
}

// Budžeti vojski u Odbrani na Komandnom stolu (REQ-SW-1325, Issue #798): raspodjela kase Vojska "Važi sada / Nacrt"
// lijevo, dosije izabrane vojske desno i prenos novca u dijalogu. Isti podaci i radnje kao stari ArmyBudgetsPanel.
function DefenseArmyBudgets({ simulationId, stateId }) {
  const { ownsState } = useMultiplayer();
  const canEdit = ownsState(Number(stateId));
  const { view, error, loading, reload, saveShares, transfer } = useArmyBudgets(simulationId, stateId);
  const [draft, setDraft] = useState({});
  const [selected, setSelected] = useState(null);
  const [notice, setNotice] = useState(null);
  const [saving, setSaving] = useState(false);
  const [transferDialog, setTransferDialog] = useState(null);
  // Vojske smiju dobiti manje od 100%: prvo se troši neraspoređeni dio, pa tek onda procenti drugih vojski (REQ-SW-1419).
  const balance = useShareBalance({ values: draft, onChange: setDraft, noun: 'vojske', hasPool: true,
    labels: Object.fromEntries((view?.armies ?? []).map((army) => [String(army.armyId), army.name])) });

  useEffect(() => { setDraft(sharesDraftFromView(view)); }, [view]);

  if (!view) {
    return (
      <section className="ks-plate ks-defense-work" aria-label="Budžeti vojski">
        {error ? <ErrorState title="Budžeti vojski nisu učitani" message={error} onRetry={reload} isRetrying={loading} />
          : <LoadingState message="Učitavanje budžeta vojski…" />}
      </section>
    );
  }
  const rows = buildArmyBudgetRows(view, draft);
  const summary = summarizeArmyBudgets(view, draft);
  const row = rows.find(({ key }) => key === selected) ?? rows[0];
  const hasArmies = view.armies.length > 0;
  const replaceDraft = (next) => {
    balance.clearLimit();
    setDraft(next);
  };
  const save = async () => {
    setSaving(true);
    try {
      await saveShares(parseSharesDraft(draft));
      setNotice({ tone: 'good', text: 'Procenti vojski su sačuvani.' });
    } catch (saveError) {
      setNotice({ tone: 'bad', text: saveError.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="ks-budget-desk ks-defense-budgets">
      <section className="ks-plate ks-budget-work" aria-label="Raspodjela kase Vojska">
        <header className="ks-finance-header">
          <div>
            <h3>Raspodjela kase Vojska</h3>
            <p>
              U kasi <strong>{formatSettlementAmount(view.military)}</strong> · Neraspoređeno{' '}
              <strong className={view.unassigned.balance < 0 ? 'ks-tone-bad' : undefined}>{formatSettlementAmount(view.unassigned.balance)}</strong>
              {' '}· Obaveze vojski <strong>{formatSettlementAmount(-summary.obligations)}</strong> / potez
            </p>
          </div>
        </header>
        <div className="ks-scroll ks-budget-scroll">
          {canEdit ? null : <p className="ks-finance-notice">Samo pregled. Procente i prenose mijenja vlasnik države.</p>}
          <p className={`ks-finance-notice ks-tone-${summary.finding.tone}`} role="status">{summary.finding.text}</p>
          {hasArmies ? (
            <ArmyBudgetTable rows={rows} draft={draft} balance={balance} canEdit={canEdit} saving={saving} selected={row?.key} onSelect={setSelected} />
          ) : <EmptyState title="Nema vojski" message="Neraspoređenom kasom upravlja ministarstvo odbrane." />}
          {canEdit && hasArmies ? <p className={`ks-finance-notice ks-tone-${summary.status.tone}`} role="status">{balance.limit || summary.status.text}</p> : null}
          {notice ? <p role="status" className={`ks-finance-notice ks-tone-${notice.tone}`}>{notice.text}</p> : null}
        </div>
        {canEdit && hasArmies ? (
          <div className="ks-finance-actions ks-budget-footer">
            <GameButton size="small" onClick={() => replaceDraft(equalSharesDraft(view))} disabled={saving}>Jednako svima</GameButton>
            <GameButton size="small" onClick={() => replaceDraft(sharesDraftFromView(view))} disabled={saving || !summary.dirty}>Poništi nacrt</GameButton>
            <GameButton size="small" variant="primary" onClick={save} busy={saving} disabled={!summary.dirty || !summary.valid}>Sačuvaj procente</GameButton>
          </div>
        ) : null}
      </section>
      <aside className="ks-plate ks-scroll ks-budget-inspector" aria-label="Dosije budžeta">
        <DefenseArmyBudgetDetail row={row} simulationId={simulationId} canEdit={canEdit}
          onTransfer={() => setTransferDialog({ to: row?.key === UNASSIGNED_KEY ? undefined : row?.key })} />
      </aside>
      <GameModal isOpen={canEdit && transferDialog !== null} eyebrow="Budžeti vojski" title="Prenos novca" size="wide" onClose={() => setTransferDialog(null)}>
        <p className="ks-finance-notice">Kasa Vojska se ne mijenja; novac prelazi između neraspoređenog dijela i budžeta vojski.</p>
        {transferDialog ? (
          <ArmyBudgetTransferForm view={view} onTransfer={transfer} initialTo={transferDialog.to} onDone={(amount) => {
            setNotice({ tone: 'good', text: `Prebačeno ${formatSettlementAmount(amount)}.` });
            setTransferDialog(null);
          }} />
        ) : null}
      </GameModal>
    </div>
  );
}

export default DefenseArmyBudgets;
