import MandateParamsEditor from './MandateParamsEditor';
import MandatePlanList from './MandatePlanList';

// Detalji opcije sa opisom parametara (REQ-SW-409): sta bi uradila sledeceg poteza, prosli potez i parametri.
function MandateOptionDetails({ option, canEdit, busy, onSaveParams }) {
  const report = option.lastReport;
  return (
    <div className="general-option-body">
      {option.preview ? (
        <div>
          <h4>Sta bih uradio sledeceg poteza</h4>
          <MandatePlanList {...option.preview} emptyText="Nista - stanje je u skladu sa parametrima." />
        </div>
      ) : null}
      {report ? (
        <div>
          <h4>Prosli potez ({report.turnNumber})</h4>
          <MandatePlanList actions={report.actions} skipped={report.skipped} emptyText="Nije bilo radnji." />
        </div>
      ) : null}
      <div>
        <h4>Parametri</h4>
        <MandateParamsEditor specs={option.paramSpecs} params={option.params} busy={busy || !canEdit} onSave={onSaveParams} />
      </div>
    </div>
  );
}

export default MandateOptionDetails;
