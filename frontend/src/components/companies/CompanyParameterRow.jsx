import { useState } from 'react';
import { PARAMETER_HINTS, formatParameterValue } from '../../utils/companyAgentUi';
import { PARAMETER_OWNER_LABELS, SOURCE_LABELS } from '../../utils/companyUi';
import { formatTurn } from '../../utils/procurementUi';

function describeChange(parameter, timeline) {
  if (parameter.source === 'initial') return 'nije menjan';
  const parts = [SOURCE_LABELS[parameter.source] ?? parameter.source, formatTurn(parameter.updatedTurn, timeline)];
  if (parameter.cooldownUntil && parameter.cooldownUntil > (timeline?.turn ?? 0)) parts.push(`pauza do ${formatTurn(parameter.cooldownUntil, timeline)}`);
  return parts.join(' · ');
}

// Jedan parametar agenta: vrednost, pocetna vrednost (nagib misije), korak, logicke granice i poslednja promena (REQ-SW-170).
function CompanyParameterRow({ parameter, isTilted, timeline, isBusy, onSave, readOnly = false }) {
  const [draft, setDraft] = useState(null);
  const value = Number(draft?.value);
  const invalid = draft ? !Number.isFinite(value) || draft.value === '' || value < parameter.min || value > parameter.max : false;

  const save = async () => {
    const saved = await onSave(parameter, { ...draft, value });
    if (saved) setDraft(null);
  };

  return (
    <tr className={draft ? 'companies-edit-row' : ''}>
      <td>
        <strong>{parameter.label}</strong>
        {isTilted ? <span className="procurement-badge">misija</span> : null}
        <span className="muted-text procurement-subline" title={parameter.key}>{PARAMETER_HINTS[parameter.key] ?? ''}</span>
      </td>
      <td>
        {draft ? (
          <input type="number" step={parameter.step || 'any'} min={parameter.min} max={parameter.max} value={draft.value}
            aria-label={`Nova vrednost: ${parameter.label}`} onChange={(event) => setDraft({ ...draft, value: event.target.value })} />
        ) : (
          <>
            <strong>{formatParameterValue(parameter.value)}</strong>
            <span className="muted-text procurement-subline">pocetno {formatParameterValue(parameter.initial)}</span>
          </>
        )}
      </td>
      <td>
        ±{formatParameterValue(parameter.step)}
        <span className="muted-text procurement-subline">{formatParameterValue(parameter.min)} do {formatParameterValue(parameter.max)}</span>
      </td>
      <td>{PARAMETER_OWNER_LABELS[parameter.changedBy] ?? parameter.changedBy}</td>
      <td>
        {draft ? (
          <input type="text" placeholder="Razlog (upisuje se u istoriju)" value={draft.reason} maxLength={200}
            onChange={(event) => setDraft({ ...draft, reason: event.target.value })} />
        ) : (
          <>
            {describeChange(parameter, timeline)}
            {parameter.source !== 'initial' && parameter.reason ? <span className="muted-text procurement-subline">{parameter.reason}</span> : null}
          </>
        )}
      </td>
      {readOnly ? null : <td className="companies-row-actions">
        {draft ? (
          <>
            <button type="button" className="button primary" onClick={save} disabled={isBusy || invalid}>Sacuvaj</button>
            <button type="button" className="button ghost" onClick={() => setDraft(null)} disabled={isBusy}>Odustani</button>
          </>
        ) : (
          <button type="button" className="button ghost" onClick={() => setDraft({ value: parameter.value, reason: '' })} disabled={isBusy}>Postavi</button>
        )}
      </td>}
    </tr>
  );
}

export default CompanyParameterRow;
