import { formatEur, formatInfrastructure, formatMultiplier, formatPopulation } from '../../utils/cityEconomyUi';
import { summarizeCityFactories } from '../../utils/cityFactoryPanelUi';
import { describeGraduateRate } from '../../utils/educationUi';
import CityPopulationCard from '../CityPopulationCard';
import CityBirthSummary from './CityBirthSummary';
import CityDeskOverview from './CityDeskOverview';
import NationalityCard from '../NationalityCard';
import { Chip, GameButton, GamePanel } from '../ui';

function AssetSummaryCard({ title, count, facts, warning, actionLabel, onOpen }) {
  return (
    <GamePanel as="article" className="asset-summary-card">
      <header>
        <h3 className="ui-title">{title} {count === null ? null : <Chip>{count}</Chip>}</h3>
        <GameButton onClick={onOpen}>{actionLabel}</GameButton>
      </header>
      <dl>
        {facts.map((fact) => (
          <div key={fact.label}><dt>{fact.label}</dt><dd className={fact.tone ?? ''}>{fact.value}</dd></div>
        ))}
      </dl>
      {warning ? <p className="asset-summary-warning">{warning}</p> : null}
    </GamePanel>
  );
}

function cityServices(city, universities) {
  const factories = summarizeCityFactories(city);
  const openUniversities = universities.filter((university) => !university.isClosed);
  const graduates = openUniversities.reduce((sum, university) => sum + university.expectedGraduates, 0);
  const upkeep = openUniversities.reduce((sum, university) => sum + university.upkeep, 0);
  return [
    {
      key: 'factories',
      title: 'Fabrike',
      count: factories.count,
      actionLabel: factories.count > 0 ? 'Upravljaj fabrikama' : 'Otvori gradnju fabrike',
      facts: [
        { label: 'Radnici / mjesta', value: `${formatPopulation(factories.employed)} / ${formatPopulation(factories.jobCapacity)}` },
        { label: 'Profit / potez', value: formatEur(factories.income), tone: factories.income > 0 ? 'positive' : '' }
      ],
      warningCount: factories.atRisk,
      warning: factories.atRisk > 0 ? `${factories.atRisk} fabrika blizu pada nivoa` : ''
    },
    {
      key: 'universities',
      title: 'Univerziteti',
      count: universities.length,
      actionLabel: universities.length > 0 ? 'Upravljaj univerzitetima' : 'Otvori univerzitete',
      facts: [
        { label: 'Diplomci', value: describeGraduateRate(graduates) },
        { label: 'Održavanje / potez', value: upkeep ? `−${formatEur(upkeep)}` : formatEur(0), tone: upkeep > 0 ? 'negative' : '' }
      ],
      warning: universities.length > openUniversities.length ? 'Univerziteti su zatvoreni dok traje okupacija' : ''
    },
    {
      key: 'infrastructure',
      title: 'Infrastruktura',
      count: null,
      actionLabel: 'Otvori ulaganja',
      facts: [
        { label: 'Nivo', value: formatInfrastructure(city.infrastructure) },
        { label: 'Privlačnost', value: formatMultiplier(city.infrastructureAttraction) }
      ]
    }
  ];
}

function CityOverviewTab({ city, nationalities, birthScheme, universities, populationFootnote, onOpenTab, desk = false }) {
  const services = cityServices(city, universities);
  const population = (
    <>
      <CityPopulationCard city={city} desk={desk} />
      <NationalityCard variant={desk ? 'embedded' : 'compact'} nationalities={nationalities} homeLabel="domaći" footnote={populationFootnote} />
      <CityBirthSummary scheme={birthScheme} onOpen={() => onOpenTab('infrastructure')} />
    </>
  );

  if (desk) {
    return <CityDeskOverview city={city} population={population} services={services} onOpenTab={onOpenTab} />;
  }

  return (
    <div className="city-layout">
      <aside className="city-layout-aside">{population}</aside>
      <div className="city-layout-main">
        <div className="asset-summary-grid">
          {[services[2], services[0], services[1]].map((service) => (
            <AssetSummaryCard key={service.key} {...service} onOpen={() => onOpenTab(service.key)} />
          ))}
        </div>
      </div>
    </div>
  );
}

export default CityOverviewTab;
