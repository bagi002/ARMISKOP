import { describeLastReport } from '../../../utils/mandateUi';
import DirectiveSwitch from '../directive/DirectiveSwitch';

// Opcija mandata kao kartica (REQ-SW-380, REQ-SW-409): prekidac, "sta radi", prosli potez i parametri na klik.
// Opcije ulaganja se ukljucuju u svom uredjivacu (nacrt + cuvanje), pa ovdje imaju samo oznaku stanja;
// opcije sa opisom parametara (ministar odbrane) imaju prekidac i uredjivac parametara sa pregledom.
function MandateOptionCard({ option, canEdit, busy, expanded, onToggle, onExpand, children }) {
  const hasDirective = Boolean(option.directiveMinistry);
  const hasEditor = hasDirective || Boolean(option.paramSpecs?.length);
  const previewCount = option.preview?.actions?.length ?? 0;
  return (
    <article className={`mandate-option ${option.enabled ? 'on' : ''}`}>
      <div className="mandate-option-head">
        {hasDirective ? (
          <div className="mandate-option-title">
            <strong>{option.label}</strong>
            <span className={`mandate-chip ${option.enabled ? 'on' : ''}`}>{option.enabled ? 'Ukljuceno' : 'Iskljuceno'}</span>
          </div>
        ) : (
          <DirectiveSwitch checked={option.enabled} disabled={!canEdit || busy} onChange={onToggle} title={option.label} />
        )}
        {hasEditor ? (
          <button type="button" className={`button ${hasDirective && !option.enabled && !expanded ? 'secondary' : 'ghost'}`} onClick={onExpand}>
            {expanded ? 'Zatvori' : hasDirective && !option.enabled ? 'Ukljuci i podesi' : `Podesi${previewCount ? ` (${previewCount})` : ''}`}
          </button>
        ) : null}
      </div>
      <p className="dir-hint">{option.summary}</p>
      {hasDirective && !option.enabled && !expanded ? (
        <p className="dir-hint">Opcija se ukljucuje u uredjivacu: otvori ga, ukljuci prekidac, podesi ciljeve i sacuvaj.</p>
      ) : null}
      {option.needsConfirmation ? <p className="dir-hint">Odluke ove opcije cekaju tvoju potvrdu.</p> : null}
      {hasEditor ? <p className="mandate-option-last">{describeLastReport(option.lastReport)}</p> : null}
      {expanded ? <div className="mandate-option-editor">{children}</div> : null}
    </article>
  );
}

export default MandateOptionCard;
