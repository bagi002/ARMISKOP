import { formatEur, formatXp } from '../../utils/cityEconomyUi';
import { describeIncome, professionName, resolveDevelopmentStatus } from '../../utils/cityDevelopmentUi';
import { describeCityPerk, describePerk } from '../../utils/developmentPerkUi';
import FactoryNameEditor from '../FactoryNameEditor';
import FactoryXpMeter from '../FactoryXpMeter';
import DevelopmentInvestSlider from '../invest/DevelopmentInvestSlider';
import CityAssetDetail from './CityAssetDetail';
import CityDevelopmentStaff from './CityDevelopmentStaff';
import { DEVELOPMENT_EXPLANATIONS } from './CityDevelopmentRules';
import { Chip } from '../ui';

const STATUS_TONE = { good: 'green', warn: 'gold', bad: 'red' };

function CityDevelopmentDetail({ company, cityPerks, otherNames, fund, busyAction, onInvest, onRename }) {
  const status = resolveDevelopmentStatus(company);
  return (
    <CityAssetDetail
      label={`Razvojna kompanija ${company.name}`}
      header={(
        <>
          <FactoryNameEditor
            key={company.name}
            name={company.name}
            otherNames={otherNames}
            entityLabel="razvojnu kompaniju"
            takenMessage="Razvojna kompanija sa ovim imenom već postoji."
            isBusy={busyAction === `rename-development-${company.id}`}
            onRename={(name) => onRename(company.id, name)}
          />
          <Chip tone={STATUS_TONE[status.tone]}>{status.label}</Chip>
          <Chip>{company.typeLabel}</Chip>
        </>
      )}
      investment={(
        <DevelopmentInvestSlider company={company} fund={fund} isBusy={busyAction === `invest-development-${company.id}`}
          onInvest={onInvest} />
      )}
      state={(
        <>
          <FactoryXpMeter factory={company} />
          <dl className="asset-facts is-three">
            <div><dt>Inženjeri / mjesta</dt><dd>{company.filledSeats} / {company.seats}</dd></div>
            <div><dt>Prihod / potez</dt><dd className={company.income > 0 ? 'positive' : 'asset-profit-low'}>{formatEur(company.income)}</dd></div>
            <div>
              <dt>Pad XP / potez</dt>
              <dd className={company.dropsNextTurn ? 'negative' : ''}>−{formatXp(company.xpDecay)}</dd>
              <small>{company.dropsNextTurn ? 'pada nivo sljedećeg poteza' : 'nivo se drži'}</small>
            </div>
            <div><dt>Cijena XP poena</dt><dd>{formatEur(company.xpPointCost)}</dd></div>
          </dl>
          <p className="asset-output-note">{describeIncome(company)}</p>
          {describePerk(company.typeKey) ? (
            <p className="asset-output-note">{describePerk(company.typeKey)} {describeCityPerk(company.typeKey, cityPerks)}</p>
          ) : null}
        </>
      )}
      staff={<CityDevelopmentStaff company={company} professionName={professionName(company.profession)} />}
      explanations={DEVELOPMENT_EXPLANATIONS}
    />
  );
}

export default CityDevelopmentDetail;
