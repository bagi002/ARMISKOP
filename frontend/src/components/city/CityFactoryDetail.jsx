import { formatEur, formatXp } from '../../utils/cityEconomyUi';
import { resolveFactoryStatus } from '../../utils/cityFactoryPanelUi';
import FactoryEngineerEffects from '../education/FactoryEngineerEffects';
import FactoryNameEditor from '../FactoryNameEditor';
import FactoryXpMeter from '../FactoryXpMeter';
import FactoryInvestSlider from '../invest/FactoryInvestSlider';
import CityAssetDetail from './CityAssetDetail';
import CityFactoryFacts from './CityFactoryFacts';
import { FACTORY_EXPLANATIONS } from './CityRules';
import { Chip } from '../ui';

const STATUS_TONE = { good: 'green', warn: 'gold', bad: 'red' };

function CityFactoryDetail({ city, factory, otherNames, costs, fund, isPayerOwner, busyAction, onInvest, onRename }) {
  const status = resolveFactoryStatus(factory);
  return (
    <CityAssetDetail
      label={`Fabrika ${factory.name}`}
      header={(
        <>
          <FactoryNameEditor
            key={factory.name}
            name={factory.name}
            otherNames={otherNames}
            isBusy={busyAction === `rename-factory-${factory.id}`}
            onRename={(name) => onRename(factory.id, name)}
          />
          <Chip tone={STATUS_TONE[status.tone]}>{status.label}</Chip>
        </>
      )}
      notes={factory.ministerInvestment ? (
        <p className="gov-minister-invest" title="Ulaganje ministra industrije po mandatu (REQ-SW-312)">
          🏭 Ministar industrije u potezu {factory.ministerInvestment.turnNumber} uložio {formatEur(factory.ministerInvestment.cost)}
          {' '}({formatXp(factory.ministerInvestment.xp)}) · cilj: {factory.ministerInvestment.goals.join(', ')}
        </p>
      ) : null}
      investment={(
        <FactoryInvestSlider city={city} factory={factory} max={costs.maxFactoryXpPerAction} fund={fund} outcomeOnly
          isPayerOwner={isPayerOwner} isBusy={busyAction === `invest-${factory.id}`} onInvest={onInvest} />
      )}
      state={(
        <>
          <FactoryXpMeter factory={factory} />
          <CityFactoryFacts factory={factory} />
        </>
      )}
      staff={<FactoryEngineerEffects factory={factory} />}
      explanations={FACTORY_EXPLANATIONS}
    />
  );
}

export default CityFactoryDetail;
