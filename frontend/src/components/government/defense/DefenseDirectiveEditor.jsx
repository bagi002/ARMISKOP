import { useEffect, useRef, useState } from 'react';
import { createDirectiveDraft, describeDraftChange } from '../../../utils/defenseMandateDraftUi';
import { formatSettlementAmount } from '../../../utils/stateSettlementDeskUi';
import { ConfirmDialog, GameButton } from '../../ui';
import MandateComparison from '../mandate/MandateComparison';
import MandatePlanList from '../mandate/MandatePlanList';

function DirectivePreview({ option, finance, changed }) {
  const military = finance?.budgets?.categories?.find(({ key }) => key === 'military');
  return (
    <section className="ks-mandate-preview">
      <h5>Procjena po važećem pravilu</h5>
      <p>Kasa Vojska <strong>{formatSettlementAmount(military?.balance)}</strong></p>
      {changed ? <p className="ks-tone-quiet">Procjena za nacrt biće dostupna poslije čuvanja.</p> : null}
      {!option.enabled ? <p>Važeća smjernica je isključena.</p> : null}
      {option.preview ? <MandatePlanList {...option.preview} emptyText="Nema planiranih radnji." />
        : <p>Dostupni zapis nema procjenu za ovu smjernicu.</p>}
    </section>
  );
}

function DefenseDirectiveEditor({ option, draft: stored, onChange, canEdit, mandate, finance, onSaved, onReport }) {
  const [confirm, setConfirm] = useState(null);
  const [notice, setNotice] = useState('');
  const noticeRef = useRef(null);
  const draft = stored ?? createDirectiveDraft(option);
  const checked = describeDraftChange(option, draft);
  const invalid = Object.keys(checked.errors).length > 0;
  const changed = invalid || checked.changes.length > 0;
  const busy = mandate.busy;
  useEffect(() => {
    if (notice) noticeRef.current?.focus({ preventScroll: true });
  }, [notice]);

  const save = async () => {
    if (!confirm || busy) return;
    const saved = await mandate.saveOption(option.key, confirm.patch);
    setConfirm(null);
    if (saved) {
      onChange(null);
      onSaved();
      setNotice(`Smjernica „${option.label}“ je sačuvana.`);
    }
  };
  const change = (next) => {
    setNotice('');
    onChange(next);
  };
  return (
    <section className="ks-plate ks-mandate-editor" aria-label={option.label}>
      <header>
        <h4>{option.label}</h4>
        {option.summary ? <p>{option.summary}</p> : null}
      </header>
      <div className="ks-scroll ks-mandate-editor-scroll">
        <div className="ks-mandate-comparison">
          {canEdit ? null : <p className="ks-tone-quiet">Samo pregled. Smjernice mijenja ovlašćeni igrač.</p>}
          <MandateComparison option={option} draft={draft} errors={checked.errors} canEdit={canEdit} busy={busy} onChange={change} />
        </div>
        <DirectivePreview option={option} finance={finance} changed={changed} />
      </div>
      <footer>
        {notice ? <p className="ks-tone-good" ref={noticeRef} tabIndex={-1} role="status">{notice}</p> : null}
        {mandate.error ? <p className="ks-tone-bad" role="alert">{mandate.error}</p> : null}
        <div className="ks-finance-actions">
          <GameButton size="small" onClick={() => onReport(option.key)} disabled={busy}>Otvori izvještaj</GameButton>
          {canEdit ? (
            <>
              <GameButton size="small" onClick={() => change(null)} disabled={!changed || busy}>Poništi nacrt</GameButton>
              <GameButton size="small" variant="primary" onClick={() => setConfirm(checked)} disabled={!changed || invalid || busy}>Sačuvaj smjernicu</GameButton>
            </>
          ) : null}
        </div>
      </footer>
      <ConfirmDialog isOpen={Boolean(confirm)} title="Sačuvati promjenu mandata?" confirmLabel="Potvrdi smjernicu" cancelLabel="Nastavi uređivanje"
        isBusy={busy} onConfirm={save} onCancel={() => setConfirm(null)}
        message={confirm ? (
          <>
            <p>{option.label}</p>
            <ul>{confirm.changes.map(({ key, label, from, to }) => <li key={key}>{label} · {from} → {to}</li>)}</ul>
          </>
        ) : null} />
    </section>
  );
}

export default DefenseDirectiveEditor;
