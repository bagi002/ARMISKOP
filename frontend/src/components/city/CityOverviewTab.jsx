import { formatEur, formatPopulation } from '../../utils/cityEconomyUi';
import { summarizeCityFactories } from '../../utils/cityFactoryPanelUi';
import { describeGraduateRate } from '../../utils/educationUi';
import CityInfrastructurePanel from '../CityInfrastructurePanel';
import CityPopulationCard from '../CityPopulationCard';
import NationalityCard from '../NationalityCard';

function AssetSummaryCard({ title, count, facts, warning, actionLabel, onOpen }) {
  return (
    <article className="panel-card economy-card asset-summary-card">
      <header>
        <h2>{title} <span className="city-count-pill">{count}</span></h2>
        <button type="button" className="button secondary" onClick={onOpen}>{actionLabel}</button>
      </header>
      <dl>
        {facts.map((fact) => (
          <div key={fact.label}><dt>{fact.label}</dt><dd className={fact.tone ?? ''}>{fact.value}</dd></div>
        ))}
      </dl>
      {warning ? <p className="asset-summary-warning">{warning}</p> : null}
    </article>
  );
}

// Kartica "Pregled": stanovnistvo i nacionalnosti levo; infrastruktura i zbir fabrika/univerziteta desno.
function CityOverviewTab({ city, nationalities, universities, costs, stateBudget, busyAction, populationFootnote, onInvestInfrastructure, onOpenTab }) {
  const factories = summarizeCityFactories(city);
  const openUniversities = universities.filter((university) => !university.isClosed);
  return (
    <div className="city-layout">
      <aside className="city-layout-aside">
        <CityPopulationCard city={city} />
        <NationalityCard variant="compact" nationalities={nationalities} homeLabel="domaci" footnote={populationFootnote} />
      </aside>
      <div className="city-layout-main">
        <CityInfrastructurePanel
          city={city}
          costs={costs}
          stateBudget={stateBudget}
          isBusy={busyAction === 'infrastructure'}
          onInvest={onInvestInfrastructure}
        />
        <div className="asset-summary-grid">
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
