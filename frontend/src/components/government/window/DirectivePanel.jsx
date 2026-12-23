import { describeDraftChange } from '../../../utils/defenseMandateDraftUi';
import { describeDirectiveBrief } from '../../../utils/mandateBriefUi';
import { GameButton } from '../../ui';
import { MandateReportPair } from '../defense/DefenseReport';
import MandateComparison from '../mandate/MandateComparison';

// Izabrana smjernica (REQ-SW-1422): posljednji učinak, plan sljedećeg poteza, pa važeća pravila uz nacrt.
// `children` je uređivač ulaganja, koji ima svoj plan i svoje čuvanje.
function DirectivePanel({ option, params, canEdit, busy, error, onChange, onSave, children }) {
  const specs = option.paramSpecs ?? [];
  const draft = { enabled: option.enabled, params: params ?? option.params ?? {} };
  const { changes, errors, patch } = describeDraftChange(option, draft);
  const invalid = Object.keys(errors).length > 0;
  const changed = invalid || changes.length > 0;
  return (
    <section className="ks-directive-panel" aria-label={describeDirectiveBrief(option).label}>
      <header>
        <h4>{describeDirectiveBrief(option).label}</h4>
        <p>{option.summary}</p>
        {option.needsConfirmation ? <p className="ks-tone-warn">Odluke ove smjernice čekaju tvoju potvrdu.</p> : null}
        {option.enabled ? null : <p className="ks-tone-warn">{option.preview?.actions?.length
          ? 'Smjernica je isključena. „Planirano“ pokazuje šta bi uradila kad je uključiš.' : 'Smjernica je isključena i ne radi ništa.'}</p>}
      </header>
      <div className="ks-scroll ks-directive-body">
        {children ?? (
          <>
            <MandateReportPair option={option} />
            {specs.length ? (
              <MandateComparison option={option} draft={draft} errors={errors} canEdit={canEdit} busy={busy} showState={false}
                onChange={(next) => onChange(next.params)} />
            ) : <p className="ks-tone-quiet">Ova smjernica nema parametre: samo se uključuje i isključuje.</p>}
          </>
        )}
      </div>
      {!children && canEdit && specs.length ? (
        <footer>
          {error ? <p className="ks-tone-bad" role="alert">{error}</p> : <p className="ks-tone-quiet">{changed ? `Izmjena koje nisu sačuvane: ${changes.length + Object.keys(errors).length}` : 'Sve je sačuvano'}</p>}
          <GameButton size="small" disabled={!changed || busy} onClick={() => onChange(null)}>Poništi</GameButton>
          <GameButton size="small" variant="primary" disabled={!changed || invalid || busy} onClick={() => onSave(patch.params)}>Sačuvaj smjernicu</GameButton>
        </footer>
      ) : error ? <p className="ks-tone-bad" role="alert">{error}</p> : null}
    </section>
  );
}

export default DirectivePanel;
