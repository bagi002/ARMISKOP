import { Link, useParams } from 'react-router-dom';
import {
  buildCityFactory,
  investInCityFactory,
  investInCityInfrastructure,
  renameCityFactory,
  renameSimulationCity,
  setSimulationCityAsCapital
} from '../api/simulationEconomyApi';
import useSimulationCity from '../hooks/useSimulationCity';
import SimulationSidebar from '../components/SimulationSidebar';
import CityHeader from '../components/CityHeader';
import CityStatsGrid from '../components/CityStatsGrid';
import CityInfrastructurePanel from '../components/CityInfrastructurePanel';
import CityFactoriesPanel from '../components/CityFactoriesPanel';
import { formatEur, formatXp } from '../utils/cityEconomyUi';

function SimulationCityPage() {
  const { simulationId, cityId } = useParams();
  const { record, loadError, actionError, notice, busyAction, runAction } = useSimulationCity(simulationId, cityId);

  if (loadError) {
    return (
      <section className="panel-card">
        <h1>Grad nije dostupan</h1>
        <p className="form-message error">{loadError}</p>
        <Link to={`/simulations/${simulationId}/cities`} className="button secondary">Nazad na gradove</Link>
      </section>
    );
  }

  if (!record) {
    return <section className="panel-card"><p className="muted-text">Ucitavanje grada...</p></section>;
  }

  const { city, costs, stateBudget, simulation } = record;
  const factoryName = (factoryId) => city.factories.find((factory) => factory.id === factoryId)?.name ?? 'Fabrika';

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="cities" />
      <div className="simulation-main-content city-page">
        <CityHeader
          key={city.id}
          simulationId={simulationId}
          simulationName={simulation.name}
          city={city}
          stateBudget={stateBudget}
          isRenaming={busyAction === 'rename'}
          onRename={(name) => runAction('rename', () => renameSimulationCity(simulationId, cityId, name), `Grad je preimenovan u "${name}".`)}
          isSettingCapital={busyAction === 'capital'}
          onSetCapital={() => runAction(
            'capital',
            () => setSimulationCityAsCapital(simulationId, cityId),
            `${city.name} je novi glavni grad drzave ${city.stateName}.`
          )}
        />
        {actionError ? <p className="form-message error city-page-message">{actionError}</p> : null}
        {notice ? <p className="form-message success city-page-message" role="status">{notice}</p> : null}
        <CityStatsGrid city={city} />
        <div className="city-panels-grid">
          <CityInfrastructurePanel
            city={city}
            costs={costs}
            stateBudget={stateBudget}
            isBusy={busyAction === 'infrastructure'}
            onInvest={(points, cost) => runAction(
              'infrastructure',
              () => investInCityInfrastructure(simulationId, cityId, points),
              `Infrastruktura je povecana za ${points} poena (${formatEur(cost)}).`
            )}
          />
          <CityFactoriesPanel
            city={city}
            costs={costs}
            stateBudget={stateBudget}
            busyAction={busyAction}
            suggestedFactoryName={record.suggestedFactoryName}
            onBuild={(name) => runAction(
              'build',
              () => buildCityFactory(simulationId, cityId, name),
              `Izgradjena je fabrika "${name}" (${formatEur(costs.factoryBuildCost)}).`
            )}
            onInvest={(factoryId, points, cost) => runAction(
              `invest-${factoryId}`,
              () => investInCityFactory(simulationId, cityId, factoryId, points),
              `${factoryName(factoryId)} je dobila ${formatXp(points)} (${formatEur(cost)}).`
            )}
            onRename={(factoryId, name) => runAction(
              `rename-factory-${factoryId}`,
              () => renameCityFactory(simulationId, cityId, factoryId, name),
              `Fabrika "${factoryName(factoryId)}" je preimenovana u "${name}".`
            )}
          />
        </div>
      </div>
    </div>
  );
}

export default SimulationCityPage;
