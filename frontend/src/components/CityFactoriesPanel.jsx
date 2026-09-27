import {
  FACTORY_BASE_WORKERS,
  FACTORY_BUILD_COST,
  FACTORY_BUILD_COST_STEP_RATIO,
  FACTORY_PROFIT_PER_WORKER,
  FACTORY_WORKERS_PER_XP,
  FACTORY_XP_DECAY_RATE,
  FACTORY_XP_POINT_COST,
  FACTORY_XP_STEP
} from '../utils/economyEngine.js';
import { formatEur, formatPopulation, formatXp } from '../utils/cityEconomyUi';
import CityFactoryBuildCard from './CityFactoryBuildCard';
import CityFactoryCard from './CityFactoryCard';

function CityFactoriesPanel({ city, costs, stateBudget, busyAction, suggestedFactoryName, onBuild, onInvest }) {
  return (
    <section className="panel-card economy-card city-panel city-factories-panel">
      <div className="city-panel-heading">
        <h2>Fabrike <span className="muted-text">({city.factories.length})</span></h2>
        <div className="city-chip-row">
          <span className="city-chip">{formatPopulation(city.employed)} / {formatPopulation(city.jobCapacity)} radnika</span>
          <span className="city-chip positive">{formatEur(city.projectedFactoryIncome)} / potez</span>
          {city.factoryXpDecay > 0 ? <span className="city-chip negative">-{formatXp(city.factoryXpDecay)} / potez</span> : null}
        </div>
      </div>
      <details className="city-rules">
        <summary>Kako rade fabrike?</summary>
        <p className="muted-text">
          Fabrika ima XP poene. Prelaz sa nivoa L na L+1 trazi {FACTORY_XP_STEP} x L poena, a nivo nema gornju granicu.
          Nivo 1 daje {formatPopulation(FACTORY_BASE_WORKERS)} radnih mesta, a svaki sledeci nivo dodaje{' '}
          {FACTORY_WORKERS_PER_XP} radnih mesta po XP poenu koji trazi (skuplji nivo, vise radnika: prelaz
          L -&gt; L+1 dodaje {formatPopulation(FACTORY_WORKERS_PER_XP * FACTORY_XP_STEP)} x L). Radnik donosi{' '}
          {formatEur(FACTORY_PROFIT_PER_WORKER)} profita i 1 EUR vise poreza, pa fabrika bez dovoljno radnika donosi
          srazmerno manje (90% radnika = 90% planiranog profita). Svaki potez fabrika gubi{' '}
          {FACTORY_XP_DECAY_RATE * 100}% svojih XP poena, pa bez ulaganja pada nivo. Jedan XP poen kosta{' '}
          {formatEur(FACTORY_XP_POINT_COST)}. Prva fabrika u gradu kosta {formatEur(FACTORY_BUILD_COST)}, a svaka
          postojeca fabrika poskupljuje sledecu za {formatEur(FACTORY_BUILD_COST * FACTORY_BUILD_COST_STEP_RATIO)},
          pa se vise isplati podizati nivo postojece fabrike nego graditi mnogo malih.
        </p>
      </details>
      <div className="city-factory-grid">
        {city.factories.map((factory) => (
          <CityFactoryCard
            key={factory.id}
            factory={factory}
            costs={costs}
            stateBudget={stateBudget}
            busyAction={busyAction}
            onInvest={onInvest}
          />
        ))}
        <CityFactoryBuildCard
          suggestedName={suggestedFactoryName ?? ''}
          cityFactoryNames={city.factories.map((factory) => factory.name)}
          buildCost={costs.factoryBuildCost}
          stateBudget={stateBudget}
          isBusy={busyAction === 'build'}
          onBuild={onBuild}
        />
      </div>
      {city.factories.length === 0 ? (
        <p className="city-empty-note muted-text">U gradu jos nema fabrika, pa su svi stanovnici nezaposleni.</p>
      ) : null}
    </section>
  );
}

export default CityFactoriesPanel;
