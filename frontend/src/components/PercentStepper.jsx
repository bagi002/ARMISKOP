import { PERCENT_STEP } from '../utils/battleRoundApprovalUi';

function PercentStepper({ percent, maxPercent, onStep, disabled, label }) {
  return (
    <div className={`percent-stepper ${percent !== 100 ? 'adjusted' : ''}`}>
      <button
        type="button"
        className="button ghost small"
        onClick={() => onStep(-PERCENT_STEP)}
        disabled={disabled || percent <= 0}
        aria-label={`${label}: smanji za ${PERCENT_STEP}%`}
      >
        -{PERCENT_STEP}%
      </button>
      <span className="percent-stepper-value">{percent}%</span>
      <button
        type="button"
        className="button ghost small"
        onClick={() => onStep(PERCENT_STEP)}
        disabled={disabled || percent >= maxPercent}
        aria-label={`${label}: povecaj za ${PERCENT_STEP}%`}
      >
        +{PERCENT_STEP}%
      </button>
    </div>
  );
}

export default PercentStepper;
