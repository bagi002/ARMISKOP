import { CONTROL_OPTIONS } from '../../utils/kinSupportUi';

// Ko vodi novu vladu u egzilu (REQ-SW-706): AI ili igrac, a tada njegova drzava prelazi na AI.
function KinControlChoice({ value, onChange, disabled, canSwitch }) {
  const options = canSwitch ? CONTROL_OPTIONS : CONTROL_OPTIONS.filter((option) => option.key === 'ai');
  return (
    <div className="uprising-targets kin-control" role="radiogroup" aria-label="Ko vodi novu vladu u egzilu">
      {options.map((option) => (
        <button key={option.key} type="button" role="radio" aria-checked={value === option.key} disabled={disabled}
          className={`uprising-target ${value === option.key ? 'selected' : ''}`} onClick={() => onChange(option.key)}>
          <strong>{option.label}</strong>
          <span>{option.hint}</span>
        </button>
      ))}
    </div>
  );
}

export default KinControlChoice;
