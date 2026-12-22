import { useEffect, useRef } from 'react';
import { describeStyleChange, findGeneralStyle } from '../../../../../shared/military/generalStyles.js';
import { GameButton } from '../../ui';

const stateLabel = (enabled) => (enabled ? 'uključeno' : 'isključeno');

// Pregled izmjena prije primjene stila (REQ-SW-1373): po opciji šta se uključuje i koji se parametar mijenja.
function GeneralStylePreview({ options, styleKey, busy, onApply, onCancel }) {
  const headingRef = useRef(null);
  useEffect(() => headingRef.current?.focus?.(), [styleKey]);
  const changes = describeStyleChange(options, styleKey);
  const style = findGeneralStyle(styleKey);
  return (
    <section className="ks-panel ks-general-detail" aria-labelledby="general-pregled">
      <header>
        <h2 id="general-pregled" ref={headingRef} tabIndex={-1}>{style ? `${style.label}: šta se mijenja` : 'Isključi generala: šta se mijenja'}</h2>
        <div className="ks-formation-actions">
          <GameButton variant="ghost" size="small" disabled={busy} onClick={onCancel}>Odustani</GameButton>
          <GameButton variant="primary" size="small" disabled={busy || !changes.length} onClick={onApply}>{style ? `Primijeni „${style.label}“` : 'Isključi sve opcije'}</GameButton>
        </div>
      </header>
      <p className="ui-muted">Ništa se ne mijenja dok ne potvrdiš. Ručno naređenje jedinici uvijek ima prednost.</p>
      <div className="ks-general-scroll">
        <table className="ks-formation-supply ks-general-changes">
          <thead><tr><th scope="col">Opcija</th><th scope="col">Sada</th><th scope="col">Poslije</th></tr></thead>
          {changes.map((change) => (
            <tbody key={change.key}>
              <tr className="is-option">
                <th scope="row">{change.label}</th>
                <td>{stateLabel(change.wasEnabled)}</td>
                <td className={change.wasEnabled === change.enabled ? undefined : 'is-changed'}>{stateLabel(change.enabled)}</td>
              </tr>
              {change.params.map((param) => (
                <tr key={param.key}><th scope="row">{param.label}</th><td>{param.from}</td><td className="is-changed">{param.to}</td></tr>
              ))}
            </tbody>
          ))}
        </table>
      </div>
    </section>
  );
}

export default GeneralStylePreview;
