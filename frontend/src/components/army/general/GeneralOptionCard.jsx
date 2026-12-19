import { useState } from 'react';
import DirectiveSwitch from '../../government/directive/DirectiveSwitch';
import { describeReport } from '../../../utils/armyGeneralUi';
import MandateParamsEditor from '../../government/mandate/MandateParamsEditor';
import MandatePlanList from '../../government/mandate/MandatePlanList';
import { GameButton } from '../../ui';


// Opcija generala: prekidac, sta radi, sta bi uradio sledeceg poteza, prosli potez i parametri (REQ-SW-401).
function GeneralOptionCard({ option, busy, onToggle, onSaveParams }) {
  const [open, setOpen] = useState(false);
  const [lastReport] = option.reports ?? [];
  const previewCount = option.preview.actions.length;

  return (
    <article className={`mandate-option general-option ${option.enabled ? 'on' : ''}`}>
      <div className="mandate-option-head">
        <DirectiveSwitch checked={option.enabled} disabled={busy} onChange={onToggle} title={option.label} />
        <GameButton variant="ghost" onClick={() => setOpen((value) => !value)}>
          {open ? 'Zatvori' : `Detalji${previewCount ? ` (${previewCount})` : ''}`}
        </GameButton>
      </div>
      <p className="dir-hint">{option.summary}</p>
      <p className="mandate-option-last">{describeReport(lastReport)}</p>
      {open ? (
        <div className="general-option-body">
          <div>
            <h4>Šta bih uradio sljedećeg poteza</h4>
            <MandatePlanList {...option.preview} emptyText="Ništa - stanje je u skladu sa ciljevima i parametrima." />
          </div>
          {lastReport ? (
            <div>
              <h4>Prošli potez ({lastReport.turnNumber})</h4>
              <MandatePlanList actions={lastReport.actions} skipped={lastReport.skipped} emptyText="Nije bilo radnji." />
            </div>
          ) : null}
          {option.paramSpecs.length ? (
            <div>
              <h4>Parametri</h4>
              <MandateParamsEditor specs={option.paramSpecs} params={option.params} busy={busy} onSave={onSaveParams} />
            </div>
          ) : null}
        </div>
      ) : null}
    </article>
  );
}

export default GeneralOptionCard;
