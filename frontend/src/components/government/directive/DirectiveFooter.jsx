import { formatEur } from '../../../utils/cityEconomyUi';

// Traka na dnu: sta bi ministar uradio sledeceg poteza i cuvanje izmena.
function DirectiveFooter({ enabled, plan, dirty, busy, canEdit, notice, onReset, onSave }) {
  return (
    <div className={`dir-footer ${dirty ? 'dirty' : ''}`}>
      <span className="dir-footer-plan">
        {enabled
          ? <>Sledeci potez: <strong>{formatEur(plan?.spent ?? 0)}</strong> · {plan?.actions.length ?? 0} ulaganja</>
          : 'Ministar ne upravlja kasom'}
      </span>
      {canEdit && dirty ? (
        <>
          <button type="button" className="button ghost" disabled={busy} onClick={onReset}>Ponisti</button>
          <button type="button" className="button primary" disabled={busy} onClick={onSave}>{busy ? 'Cuvanje...' : 'Sacuvaj'}</button>
        </>
      ) : <small>{notice || 'Sve je sacuvano'}</small>}
    </div>
  );
}

export default DirectiveFooter;
