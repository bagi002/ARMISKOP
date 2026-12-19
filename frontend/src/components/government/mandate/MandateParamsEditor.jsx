import { useEffect, useState } from 'react';
import { GameButton } from '../../ui';


// Genericki uredjivac parametara opcije mandata iz paramSpecs (broj ili prekidac) (REQ-SW-401, REQ-SW-409).
function MandateParamsEditor({ specs, params, busy, onSave }) {
  const [draft, setDraft] = useState(params);
  useEffect(() => setDraft(params), [params]);
  const dirty = specs.some((spec) => draft[spec.key] !== params[spec.key]);

  const change = (spec, raw) => {
    const value = spec.type === 'boolean' ? raw : (raw === '' ? '' : Number(raw));
    setDraft((current) => ({ ...current, [spec.key]: value }));
  };

  return (
    <div className="general-params">
      {specs.map((spec) => (
        <label key={spec.key} className="general-param">
          <span>{spec.label}</span>
          {spec.type === 'boolean' ? (
            <input type="checkbox" checked={Boolean(draft[spec.key])} disabled={busy} onChange={(event) => change(spec, event.target.checked)} />
          ) : (
            <span className="general-param-input">
              <input type="number" min={spec.min} max={spec.max} step={spec.step ?? 1} value={draft[spec.key] ?? ''}
                disabled={busy} onChange={(event) => change(spec, event.target.value)} />
              {spec.unit ? <small>{spec.unit}</small> : null}
            </span>
          )}
        </label>
      ))}
      <div className="general-params-actions">
        <GameButton variant="ghost" disabled={!dirty || busy} onClick={() => setDraft(params)}>Poništi</GameButton>
        <GameButton disabled={!dirty || busy} onClick={() => onSave(draft)}>Sačuvaj parametre</GameButton>
      </div>
    </div>
  );
}

export default MandateParamsEditor;
