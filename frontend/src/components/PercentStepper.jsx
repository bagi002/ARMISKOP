import { PERCENT_STEP } from '../utils/battleRoundApprovalUi';
import { GameButton } from './ui';


function PercentStepper({ percent, maxPercent, onStep, disabled, label }) {
  return (
    <div className={`percent-stepper ${percent !== 100 ? 'adjusted' : ''}`}>
      <GameButton variant="ghost" size="small" onClick={() => onStep(-PERCENT_STEP)}
        disabled={disabled || percent <= 0}
        aria-label={`${label}: smanji za ${PERCENT_STEP}%`}
      >
        -{PERCENT_STEP}%
      </GameButton>
      <span className="percent-stepper-value">{percent}%</span>
      <GameButton variant="ghost" size="small" onClick={() => onStep(PERCENT_STEP)}
        disabled={disabled || percent >= maxPercent}
        aria-label={`${label}: povecaj za ${PERCENT_STEP}%`}
      >
        +{PERCENT_STEP}%
      </GameButton>
    </div>
  );
}

export default PercentStepper;
