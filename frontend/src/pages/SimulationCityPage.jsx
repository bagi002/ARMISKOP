import { Link, useParams, useSearchParams } from 'react-router-dom';
import { CONFEDERATION_PAYER, CONFEDERATION_PAYER_PARAM } from '../context/ConfederationViewContext';
import useSimulationCity from '../hooks/useSimulationCity';
import useCityActions from '../hooks/useCityActions';
import { useCityPageSelection } from '../hooks/useCityPageSelection';
import SimulationSidebar from '../components/SimulationSidebar';
import CityHeader from '../components/CityHeader';
import CityOccupationBanner from '../components/CityOccupationBanner';
import EconomyTabs from '../components/EconomyTabs';
import CityOverviewTab from '../components/city/CityOverviewTab';
import CityFactoriesTab from '../components/city/CityFactoriesTab';
import CityUniversitiesTab from '../components/city/CityUniversitiesTab';
import { formatPopulation } from '../utils/cityEconomyUi';
import { summarizeCityFactories } from '../utils/cityFactoryPanelUi';
import { resolveCityTabBudget, resolveSpendAmount } from '../utils/stateBudgetSpendUi';

function describeWorldMigration(worldMigration) {
  if (worldMigration > 0) return `Prethodni potez svetskom selidbom doslo je ${formatPopulation(worldMigration)} stanovnika (nezaposlenost ispod svetskog proseka).`;
  if (worldMigration < 0) return `Prethodni potez svetskom selidbom otislo je ${formatPopulation(-worldMigration)} stanovnika (nezaposlenost iznad svetskog proseka).`;
  return 'Selidbom stanovnici zadrzavaju nacionalnost; rodjeni u gradu su nacionalnosti zvanicnog vlasnika grada.';
}

// Grad clanice otvoren sa stranice konfederacije: kase, popusti vlade i placanje su konfederacije (REQ-SW-461).
function withPayer(record, payer) {
  const confederation = record?.confederationPayer;
  if (!confederation || payer !== 'confederation') return record;
  return {
    ...record,
    city: { ...record.city, governmentCostFactors: confederation.governmentCostFactors },
    stateBudget: confederation.budget,
    stateBudgetPots: confederation.budgetPots
  };
}

function cityTabs(city, universities) {
  const atRisk = summarizeCityFactories(city).atRisk;
  return [
    { key: 'overview', label: 'Pregled' },
    { key: 'factories', label: 'Fabrike', count: city.factories.length, alert: atRisk > 0 ? `${atRisk} fabrika blizu pada nivoa` : '' },
    { key: 'universities', label: 'Univerziteti', count: universities.length }
  ];
}

function SimulationCityPage() {
  const { simulationId, cityId } = useParams();
  const { record: loadedRecord, loadError, actionError, notice, busyAction, runAction } = useSimulationCity(simulationId, cityId);
  const selection = useCityPageSelection();
  const [searchParams] = useSearchParams();
  const asConfederation = searchParams.get(CONFEDERATION_PAYER_PARAM) === CONFEDERATION_PAYER && Boolean(loadedRecord?.confederationPayer);
  const payer = asConfederation ? CONFEDERATION_PAYER : 'state';
  const record = withPayer(loadedRecord, payer);
  const actions = useCityActions({ simulationId, cityId, record, runAction, selection, payer });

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

  const { city, costs, simulation } = record;
  const spend = (action) => resolveSpendAmount(record.stateBudgetPots, action, record.stateBudget);
  const universities = record.universities ?? [];

  return (
    <div className="simulation-home-layout">
      <SimulationSidebar mode="simulation" simulationId={simulationId} activeItem="cities" />
      <div className="simulation-main-content city-page city-page-v2">
        <CityHeader
          key={city.id}
          simulationId={simulationId}
          simulationName={simulation.name}
          city={city}
          confederation={record.confederationPayer}
          budget={resolveCityTabBudget(record, selection.tab)}
          isRenaming={busyAction === 'rename'}
          onRename={actions.renameCity}
          isSettingCapital={busyAction === 'capital'}
          onSetCapital={actions.setCapital}
        />
        {actionError ? <p className="form-message error city-page-message" role="alert">{actionError}</p> : null}
        {notice ? <p className="form-message success city-page-message" role="status">{notice}</p> : null}
        <CityOccupationBanner city={city} />
        <EconomyTabs tabs={cityTabs(city, universities)} activeKey={selection.tab} onChange={selection.selectTab} />

        {selection.tab === 'overview' ? (
          <CityOverviewTab
            city={city}
            nationalities={record.nationalities}
            universities={universities}
            costs={costs}
            stateBudget={spend('infrastructure')}
            busyAction={busyAction}
            populationFootnote={describeWorldMigration(city.lastWorldMigration)}
            onInvestInfrastructure={actions.investInfrastructure}
            onOpenTab={selection.selectTab}
          />
        ) : null}

        {selection.tab === 'factories' ? (
          <CityFactoriesTab
            city={city}
            costs={costs}
            stateBudget={spend('factory')}
            busyAction={busyAction}
            suggestedName={record.suggestedFactoryName}
            selectedId={selection.factoryId}
            onSelect={selection.selectFactory}
            onBuild={actions.buildFactory}
            onInvest={actions.investInFactory}
            onRename={actions.renameFactory}
          />
        ) : null}

        {selection.tab === 'universities' ? (
          <CityUniversitiesTab
            simulationId={simulationId}
            universities={universities}
            costs={record.universityCosts}
            suggestedName={record.suggestedUniversityName}
            stateBudget={spend('university')}
            busyAction={busyAction}
            selectedId={selection.universityId}
            onSelect={selection.selectUniversity}
            onBuild={actions.buildUniversity}
            onInvest={actions.investInUniversity}
            onUpdate={actions.updateUniversity}
          />
        ) : null}
      </div>
    </div>
  );
}

export default SimulationCityPage;
