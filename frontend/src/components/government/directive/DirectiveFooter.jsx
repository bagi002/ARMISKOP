import { formatEur } from '../../../utils/cityEconomyUi';
import { GameButton } from '../../ui';


// Traka na dnu: sta bi ministar uradio sledeceg poteza i cuvanje izmena.
function DirectiveFooter({ enabled, plan, dirty, busy, canEdit, notice, onReset, onSave }) {
  return (
    <div className={`dir-footer ${dirty ? 'dirty' : ''}`}>
      <span className="dir-footer-plan">
        {enabled
          ? <>Sljedeći potez: <strong>{formatEur(plan?.spent ?? 0)}</strong> · {plan?.actions.length ?? 0} ulaganja</>
          : 'Ministar ne upravlja kasom'}
      </span>
      {canEdit && dirty ? (
        <>
          <GameButton variant="ghost" disabled={busy} onClick={onReset}>Poništi</GameButton>
          <GameButton variant="primary" disabled={busy} onClick={onSave}>{busy ? 'Čuvanje...' : 'Sačuvaj'}</GameButton>
        </>
      ) : <small>{notice || 'Sve je sačuvano'}</small>}
    </div>
  );
}

export default DirectiveFooter;
