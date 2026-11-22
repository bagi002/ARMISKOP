import { GameButton } from './ui';
// Naziv grupe po sablonu ili rucni (REQ-SW-330): izmjena pretvara naziv u rucni.
function ArmyGroupNameField({ name, nameIsAuto, templateName, isSaving, onChange }) {
  const value = nameIsAuto ? templateName : name;

  return (
    <label>
      Naziv {nameIsAuto ? <span className="army-name-auto-badge">po sablonu</span> : null}
      <input
        type="text"
        className="army-group-name-input"
        value={value}
        placeholder={templateName}
        onChange={(event) => onChange({ name: event.target.value, nameIsAuto: false })}
        required={!nameIsAuto}
        disabled={isSaving}
      />
      {!nameIsAuto && templateName ? (
        <span className="army-name-template-hint">
          Sablon: {templateName}
          <GameButton variant="ghost" onClick={() => onChange({ name: templateName, nameIsAuto: true })}
            disabled={isSaving}
          >
            Vrati na sablon
          </GameButton>
        </span>
      ) : null}
    </label>
  );
}

export default ArmyGroupNameField;
