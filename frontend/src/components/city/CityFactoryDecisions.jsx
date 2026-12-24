import FactoryInvestSlider from '../invest/FactoryInvestSlider';
import { GamePanel } from '../ui';

// Panel "Odluke" fabrike (REQ-SW-635): jedan klizač sa cijenom i učinkom (REQ-SW-1453).
function CityFactoryDecisions({ city, factory, costs, fund, isPayerOwner, isInvesting, onInvest }) {
  return (
    <GamePanel title="Odluke" chamfered={false} className="asset-decisions">
      <FactoryInvestSlider city={city} factory={factory} max={costs.maxFactoryXpPerAction} fund={fund}
        isPayerOwner={isPayerOwner} isBusy={isInvesting} onInvest={onInvest} />
    </GamePanel>
  );
}

export default CityFactoryDecisions;
