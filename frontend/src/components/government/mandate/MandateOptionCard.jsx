import { describeLastReport } from '../../../utils/mandateUi';
import { Chip, GameButton } from '../../ui';
import DirectiveSwitch from '../directive/DirectiveSwitch';

// Smjernica resora kao red "smjernica → stanje → izmijeni" (REQ-SW-624; ranije REQ-SW-380, REQ-SW-409).
// Opcije ulaganja se ukljucuju u svom uredjivacu (nacrt + cuvanje), pa u redu imaju samo oznaku stanja;
// ostale opcije imaju prekidac, a one sa parametrima i uredjivac na "Izmijeni".
function MandateOptionCard({ option, canEdit, busy, expanded, onToggle, onExpand, children }) {
  const hasDirective = Boolean(option.directiveMinistry);
  const hasEditor = hasDirective || Boolean(option.paramSpecs?.length);
  const previewCount = option.preview?.actions?.length ?? 0;
  const editLabel = expanded ? 'Zatvori' : hasDirective && !option.enabled ? 'Ukljuci i podesi' : `Izmijeni${previewCount ? ` (${previewCount})` : ''}`;
  return (
    <li className={`gov-directive${option.enabled ? ' is-on' : ''}${expanded ? ' is-open' : ''}`}>
      <div className="gov-directive-row">
        <span className="gov-directive-text">
          <strong>{option.label}</strong>
          <small>{option.summary}</small>
          {hasEditor ? <small className="gov-directive-last">{describeLastReport(option.lastReport)}</small> : null}
          {option.needsConfirmation ? <small className="gov-directive-last">Odluke ove smjernice cekaju tvoju potvrdu.</small> : null}
        </span>
        <span className="gov-directive-state">
          {hasDirective
            ? <Chip tone={option.enabled ? 'green' : 'neutral'}>{option.enabled ? 'Ukljuceno' : 'Iskljuceno'}</Chip>
            : <DirectiveSwitch checked={option.enabled} disabled={!canEdit || busy} onChange={onToggle} title={option.enabled ? 'Ukljuceno' : 'Iskljuceno'} />}
        </span>
        {hasEditor ? <GameButton size="small" variant={expanded ? 'ghost' : 'secondary'} onClick={onExpand}>{editLabel}</GameButton> : <span />}
      </div>
      {expanded ? <div className="gov-directive-editor">{children}</div> : null}
    </li>
  );
}

export default MandateOptionCard;
