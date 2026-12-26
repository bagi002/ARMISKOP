import { MAX_RECOMMENDATION_NOTE, POT_OPTIONS } from '../../utils/confederationBudgetRequestUi';

// Drugi i treći korak preporuke (REQ-SW-1478): kase koje republika preuzima od KF i kratka poruka.
function BudgetRequestFields({ who, pots, recommended = [], hint, note, editable, onTogglePot, onNoteChange }) {
  return (
    <div className="ks-kf-rec-controls">
      <fieldset className="ks-kf-rec-pots">
        <legend>Šta republika preuzima od KF</legend>
        <div className="ks-kf-rec-pot-list">
          {POT_OPTIONS.map((option) => (
            <label key={option.key}>
              <input type="checkbox" checked={pots.includes(option.key)} disabled={!editable} aria-label={`${who}: ${option.label}`} onChange={() => onTogglePot(option.key)} />
              <span>{option.label}{recommended.includes(option.key) ? ' (preporučeno)' : ''}</span>
            </label>
          ))}
        </div>
        <p className="ui-muted ks-kf-rec-hint">Konfederacija u označenim kasama smanjuje svoja ulaganja, a republika ih vodi sama.</p>
        {hint ? <p className="ui-muted ks-kf-rec-hint">{hint}</p> : null}
      </fieldset>
      <label className="ks-kf-rec-note">
        <span>Poruka uz preporuku, po želji ({note.length}/{MAX_RECOMMENDATION_NOTE})</span>
        <textarea rows="3" maxLength={MAX_RECOMMENDATION_NOTE} value={note} disabled={!editable} aria-label={`${who}: poruka`}
          placeholder="Npr. prioritet su pruge i prvi univerzitet; odbranu preuzima KF." onChange={(event) => onNoteChange(event.target.value)} />
      </label>
    </div>
  );
}

export default BudgetRequestFields;
