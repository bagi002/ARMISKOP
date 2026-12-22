import { describePlannedActions, describeReport } from '../../../utils/armyGeneralUi';
import DirectiveSwitch from '../../government/directive/DirectiveSwitch';

// Svih osam opcija generala na jednom mjestu (REQ-SW-401, REQ-SW-1373): prekidač, plan za sljedeći potez i prošli potez.
function GeneralOptionList({ options, selectedKey, busy, onSelect, onToggle }) {
  return (
    <section className="ks-panel ks-general-options" aria-labelledby="general-opcije">
      <header><h2 id="general-opcije">Podesi sam</h2><span className="ui-muted">{options.filter((option) => option.enabled).length} / {options.length} uključeno</span></header>
      <ul>
        {options.map((option) => (
          <li key={option.key} className={option.enabled ? 'is-on' : undefined}>
            <DirectiveSwitch checked={option.enabled} disabled={busy} label={option.label} onChange={(enabled) => onToggle(option.key, enabled)} />
            <button type="button" aria-pressed={selectedKey === option.key} onClick={() => onSelect(option.key)}>
              <strong>{option.label}</strong>
              <span>{describePlannedActions(option)}</span>
              <small>{describeReport(option.reports?.[0])}</small>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default GeneralOptionList;
