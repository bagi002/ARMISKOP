import { formatEur, formatInfrastructure, formatMultiplier, formatPopulation } from '../../utils/cityEconomyUi';
import { summarizeCityFactories } from '../../utils/cityFactoryPanelUi';
import { describeGraduateRate } from '../../utils/educationUi';
import CityPopulationCard from '../CityPopulationCard';
import CityBirthSummary from './CityBirthSummary';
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

// Kartica "Pregled": stanovnistvo i nacionalnosti levo; zbir infrastrukture, fabrika i univerziteta desno (ulaganja su po karticama).
function CityOverviewTab({ city, nationalities, birthScheme, universities, populationFootnote, onOpenTab }) {
  const factories = summarizeCityFactories(city);
  const openUniversities = universities.filter((university) => !university.isClosed);
  return (
    <div className="city-layout">
      <aside className="city-layout-aside">
        <CityPopulationCard city={city} />
        <NationalityCard variant="compact" nationalities={nationalities} homeLabel="domaci" footnote={populationFootnote} />
        <CityBirthSummary scheme={birthScheme} onOpen={() => onOpenTab('infrastructure')} />
      </aside>
      <div className="city-layout-main">
        <div className="asset-summary-grid">
          <AssetSummaryCard
            title="Infrastruktura"
            count={null}
            actionLabel="Ulozi u infrastrukturu"
            onOpen={() => onOpenTab('infrastructure')}
            facts={[
              { label: 'Nivo', value: formatInfrastructure(city.infrastructure) },
              { label: 'Privlacnost', value: formatMultiplier(city.infrastructureAttraction) }
            ]}
          />
          <AssetSummaryCard
            title="Fabrike"
            count={factories.count}
            actionLabel={factories.count > 0 ? 'Upravljaj fabrikama' : 'Izgradi fabriku'}
            onOpen={() => onOpenTab('factories')}
            facts={[
              { label: 'Zaposleni', value: `${formatPopulation(factories.employed)} / ${formatPopulation(factories.jobCapacity)}` },
              { label: 'Profit / potez', value: formatEur(factories.income), tone: 'positive' }
            ]}
            warning={factories.atRisk > 0 ? `${factories.atRisk} fabrika blizu pada nivoa` : ''}
          />
          <AssetSummaryCard
            title="Univerziteti"
            count={universities.length}
            actionLabel={universities.length > 0 ? 'Upravljaj univerzitetima' : 'Izgradi univerzitet'}
            onOpen={() => onOpenTab('universities')}
            facts={[
              {
                label: 'Diplomci',
                value: describeGraduateRate(openUniversities.reduce((sum, university) => sum + university.expectedGraduates, 0))
              },
              {
                label: 'Odrzavanje / potez',
                value: `−${formatEur(openUniversities.reduce((sum, university) => sum + university.upkeep, 0))}`,
                tone: openUniversities.length > 0 ? 'negative' : ''
              }
            ]}
            warning={universities.length > openUniversities.length ? 'Univerziteti su zatvoreni dok traje okupacija' : ''}
          />
        </div>
      </div>
    </div>
  );
}

export default CityOverviewTab;
