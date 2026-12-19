import { useId } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { CONFEDERATION_PAYER, CONFEDERATION_PAYER_PARAM } from '../context/ConfederationViewContext';
import useSimulationCity from '../hooks/useSimulationCity';
import useCityActions from '../hooks/useCityActions';
import { useCityPageSelection } from '../hooks/useCityPageSelection';
import CityHeader from '../components/CityHeader';
import CityOccupationBanner from '../components/CityOccupationBanner';
import { EmptyState, LoadingState, GameButton, GameTabPanels, GameTabs } from '../components/ui';
import { resolveDirectoryBackLink } from '../utils/cityReturnPath';
import { toGameTabs } from '../utils/dossierUi';
import CityOverviewTab from '../components/city/CityOverviewTab';
import CityFactoriesTab from '../components/city/CityFactoriesTab';
import CityUniversitiesTab from '../components/city/CityUniversitiesTab';
import CityInfrastructureTab from '../components/city/CityInfrastructureTab';
import { formatPopulation } from '../utils/cityEconomyUi';
import { summarizeCityFactories } from '../utils/cityFactoryPanelUi';
import { resolveCityTabBudget, resolveSpendAmount } from '../utils/stateBudgetSpendUi';
import useActionToasts from '../hooks/useActionToasts';
import { resolveUniversityFocusLock } from '../utils/universityControlUi';

function describeWorldMigration(worldMigration) {
  if (worldMigration > 0) return `Prethodni potez svjetskom selidbom došlo je ${formatPopulation(worldMigration)} stanovnika (nezaposlenost ispod svjetskog prosjeka).`;
  if (worldMigration < 0) return `Prethodni potez svjetskom selidbom otišlo je ${formatPopulation(-worldMigration)} stanovnika (nezaposlenost iznad svjetskog prosjeka).`;
  return 'Selidbom stanovnici zadržavaju nacionalnost; rođeni se dijele po shemi rođenih grada.';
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
    { key: 'universities', label: 'Univerziteti', count: universities.length },
    { key: 'infrastructure', label: 'Infrastruktura' }
  ];
}

function SimulationCityPage() {
  const { simulationId, cityId } = useParams();
  const groupId = useId();
  const { record: loadedRecord, loadError, actionError, notice, busyAction, runAction } = useSimulationCity(simulationId, cityId);
  useActionToasts({ notice, error: actionError });
  const selection = useCityPageSelection();
  const [searchParams] = useSearchParams();
  const asConfederation = searchParams.get(CONFEDERATION_PAYER_PARAM) === CONFEDERATION_PAYER && Boolean(loadedRecord?.confederationPayer);
  const payer = asConfederation ? CONFEDERATION_PAYER : 'state';
  const record = withPayer(loadedRecord, payer);
  const actions = useCityActions({ simulationId, cityId, record, runAction, selection, payer });

  if (loadError) {
    const back = resolveDirectoryBackLink(searchParams, simulationId) ?? { to: `/simulations/${simulationId}/cities`, label: 'Nazad na gradove' };
    return (
      <EmptyState title="Grad nije dostupan" message={loadError}
        action={<GameButton to={back.to}>{back.label}</GameButton>} />
    );
  }

  if (!record) {
    return <LoadingState message="Učitavanje grada…" />;
  }

  const { city, costs, simulation } = record;
  const spend = (action) => resolveSpendAmount(record.stateBudgetPots, action, record.stateBudget);
  const universities = record.universities ?? [];
  const tabs = toGameTabs(cityTabs(city, universities));

  return (
    <div className="simulation-home-layout">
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
        <CityOccupationBanner city={city} />
        <div className="dossier-tabs"><GameTabs tabs={tabs} groupId={groupId} activeKey={selection.tab} onChange={selection.selectTab} label="Sekcije grada" /></div>

        <GameTabPanels tabs={tabs} groupId={groupId} activeKey={selection.tab}>
          {selection.tab === 'overview' ? (
            <CityOverviewTab
              city={city}
              nationalities={record.nationalities}
              birthScheme={record.birthScheme}
              universities={universities}
              populationFootnote={describeWorldMigration(city.lastWorldMigration)}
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
              stateId={city.stateId}
              focusLock={resolveUniversityFocusLock(loadedRecord?.confederationPayer?.universityControl ?? null, asConfederation, loadedRecord?.confederationPayer?.universityGuidance ?? null)}
            />
          ) : null}
          {selection.tab === 'infrastructure' ? (
            <CityInfrastructureTab
              city={city}
              costs={costs}
              stateBudget={spend('infrastructure')}
              isBusy={busyAction === 'infrastructure'}
              onInvest={actions.investInfrastructure}
              birthScheme={record.birthScheme}
              payer={payer}
              isBirthBusy={busyAction === 'birth-share'}
              onInvestBirth={actions.investBirthShare}
            />
          ) : null}
        </GameTabPanels>
      </div>
    </div>
  );
}

export default SimulationCityPage;
