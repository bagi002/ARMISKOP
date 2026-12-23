import { formatDirectiveValue } from '../../../utils/defenseMandateDraftUi';
import DirectiveSwitch from '../directive/DirectiveSwitch';

function DraftParameter({ spec, value, disabled, error, errorId, onChange }) {
  const label = `Nacrt — ${spec.label}`;
  if (spec.type === 'boolean') {
    return (
      <label className="ks-mandate-flag">
        <input type="checkbox" role="switch" aria-label={label} checked={Boolean(value)} disabled={disabled}
          onChange={(event) => onChange(event.target.checked)} />
        <span>{value ? 'Da' : 'Ne'}</span>
      </label>
    );
  }
  return (
    <>
      <input aria-label={label} type="number" min={spec.min} max={spec.max} step={spec.step ?? 1}
        disabled={disabled} value={value ?? ''} aria-invalid={Boolean(error)} aria-describedby={error ? errorId : undefined}
        onChange={(event) => onChange(event.target.value)} />
      {error ? <span className="ks-tone-bad" id={errorId}>{error}</span> : null}
    </>
  );
}

// Važeće pravilo uz nacrt i granice parametara (REQ-SW-1299). U prozoru ministra stanje mijenja prekidač u spisku,
// pa red „Stanje smjernice“ tamo nije potreban (REQ-SW-1422).
function MandateComparison({ option, draft, errors, canEdit, busy, showState = true, onChange }) {
  const specs = option.paramSpecs ?? [];
  return (
    <table className="ui-table ks-mandate-compare">
      <thead><tr><th scope="col">Pravilo</th><th scope="col">Važi sada</th><th scope="col">Nacrt</th><th scope="col">Ograničenje</th></tr></thead>
      <tbody>
        {showState ? (
          <tr>
            <th scope="row">Stanje smjernice</th>
            <td>{option.enabled ? 'Uključena' : 'Isključena'}</td>
            <td><DirectiveSwitch checked={draft.enabled} disabled={busy || !canEdit}
              title={draft.enabled ? 'Uključena' : 'Isključena'} onChange={(enabled) => onChange({ ...draft, enabled })} /></td>
            <td>Primjenjuje se od sljedećeg obračuna</td>
          </tr>
        ) : null}
        {specs.map((spec) => (
          <tr key={spec.key}>
            <th scope="row">{spec.label}</th>
            <td>{formatDirectiveValue(spec, option.params?.[spec.key])}</td>
            <td><DraftParameter spec={spec} value={draft.params[spec.key]} disabled={busy || !canEdit}
              error={errors[spec.key]} errorId={`${option.key}-${spec.key}-error`}
              onChange={(value) => onChange({ ...draft, params: { ...draft.params, [spec.key]: value } })} /></td>
            <td>{spec.type === 'boolean' ? 'Da ili ne' : `${spec.min}–${spec.max}${spec.unit ? ` ${spec.unit}` : ''}`}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default MandateComparison;
