import { formatEur, formatInfrastructure, formatMultiplier, formatPopulation } from '../../utils/cityEconomyUi';
import { summarizeCityFactories } from '../../utils/cityFactoryPanelUi';
import { describeGraduateRate } from '../../utils/educationUi';
import CityPopulationCard from '../CityPopulationCard';
import CityBirthSummary from './CityBirthSummary';
import CityDeskOverview from './CityDeskOverview';
import NationalityCard from '../NationalityCard';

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

function CityOverviewTab({ city, nationalities, birthScheme, universities, populationFootnote, onOpenTab }) {
  const services = cityServices(city, universities);
  const population = (
    <>
      <CityPopulationCard city={city} />
      <NationalityCard variant="embedded" nationalities={nationalities} homeLabel="domaći" footnote={populationFootnote} />
      <CityBirthSummary scheme={birthScheme} onOpen={() => onOpenTab('infrastructure')} />
    </>
  );

  return <CityDeskOverview city={city} population={population} services={services} onOpenTab={onOpenTab} />;
}

export default CityOverviewTab;
